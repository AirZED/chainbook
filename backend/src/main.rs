use axum::{
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        State,
    },
    http::Method,
    response::IntoResponse,
    routing::get,
    Router,
};
use chrono::Utc;
use futures::{sink::SinkExt, stream::StreamExt, TryStreamExt};
use mongodb::{bson::doc, options::ClientOptions, Collection};
use serde::{Deserialize, Serialize};
use std::{
    collections::VecDeque,
    sync::{Arc, Mutex},
    time::Duration,
};
use tokio::sync::broadcast;
use tower_http::cors::{Any, CorsLayer};
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt};

const MAX_HISTORY: usize = 20;
const MAX_CONTENT_LEN: usize = 500;
const BROADCAST_CAP: usize = 256;
const MONGO_TIMEOUT: Duration = Duration::from_secs(5);

// ── Types ─────────────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
struct ChatMessage {
    id: String,
    address: String,
    content: String,
    timestamp: String,
}

#[derive(Serialize)]
#[serde(tag = "type", rename_all = "lowercase")]
enum ServerFrame {
    History { messages: Vec<ChatMessage> },
    Message { message: ChatMessage },
}

#[derive(Deserialize)]
struct ClientFrame {
    address: String,
    content: String,
}

// ── State ─────────────────────────────────────────────────────────────────────

#[derive(Clone)]
struct AppState {
    tx: broadcast::Sender<String>,
    // In-memory ring buffer — always the source of truth for serving history.
    // Fast, never blocks, works even when MongoDB is unreachable.
    cache: Arc<Mutex<VecDeque<ChatMessage>>>,
    // MongoDB — async persistence layer only. Failures are logged but never
    // affect real-time delivery or history serving.
    mongo: Collection<ChatMessage>,
}

// ── Main ──────────────────────────────────────────────────────────────────────

#[tokio::main]
async fn main() {
    dotenvy::dotenv().ok();

    tracing_subscriber::registry()
        .with(
            tracing_subscriber::EnvFilter::new(
                std::env::var("RUST_LOG")
                    .unwrap_or_else(|_| "chainbook=debug,tower_http=info".into()),
            ),
        )
        .with(tracing_subscriber::fmt::layer())
        .init();

    // ── MongoDB ────────────────────────────────────────────────────────────────
    let db_url = std::env::var("DB_URL").unwrap_or_else(|_| {
        tracing::warn!("DB_URL not set — falling back to local MongoDB");
        "mongodb://localhost:27017".to_string()
    });

    let mut opts = ClientOptions::parse(&db_url)
        .await
        .expect("Failed to parse MongoDB URI");
    // Fail fast — don't let Atlas timeouts block anything
    opts.server_selection_timeout = Some(MONGO_TIMEOUT);

    let mongo_client = mongodb::Client::with_options(opts).expect("Failed to create MongoDB client");
    let mongo: Collection<ChatMessage> = mongo_client
        .database("chainbook")
        .collection("messages");

    // ── Warm up in-memory cache from MongoDB ───────────────────────────────────
    // If Atlas is unreachable this times out silently; the app starts with an
    // empty cache and builds up history from live messages instead.
    let cache: Arc<Mutex<VecDeque<ChatMessage>>> =
        Arc::new(Mutex::new(VecDeque::with_capacity(MAX_HISTORY)));

    match tokio::time::timeout(MONGO_TIMEOUT, fetch_from_mongo(&mongo)).await {
        Ok(Ok(msgs)) => {
            let mut c = cache.lock().unwrap();
            for m in &msgs {
                c.push_back(m.clone());
            }
            tracing::info!("✅ Connected to MongoDB — loaded {} message(s) into cache", msgs.len());
        }
        Ok(Err(e)) => tracing::warn!("❌ MongoDB unavailable at startup: {e}. Chat works but messages won't persist until Atlas IP is whitelisted."),
        Err(_) => tracing::warn!("❌ MongoDB startup fetch timed out ({}s). Chat works but messages won't persist until Atlas IP is whitelisted.", MONGO_TIMEOUT.as_secs()),
    }

    // ── App ────────────────────────────────────────────────────────────────────
    let (tx, _) = broadcast::channel::<String>(BROADCAST_CAP);
    let state = AppState { tx, cache, mongo };

    let cors = CorsLayer::new()
        .allow_methods([Method::GET, Method::OPTIONS])
        .allow_origin(Any)
        .allow_headers(Any);

    let app = Router::new()
        .route("/ws", get(ws_handler))
        .route("/health", get(|| async { "ok" }))
        .with_state(state)
        .layer(cors);

    let addr = "0.0.0.0:8080";
    tracing::info!("Chainbook backend listening on ws://{}/ws", addr);

    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("Failed to bind TCP listener");
    axum::serve(listener, app).await.unwrap();
}

// ── HTTP upgrade ───────────────────────────────────────────────────────────────

async fn ws_handler(
    upgrade: WebSocketUpgrade,
    State(state): State<AppState>,
) -> impl IntoResponse {
    upgrade.on_upgrade(|socket| handle_socket(socket, state))
}

// ── Per-connection logic ──────────────────────────────────────────────────────

async fn handle_socket(socket: WebSocket, state: AppState) {
    let (mut sender, mut receiver) = socket.split();

    // Subscribe before reading history so we never miss a message sent while
    // building the history frame.
    let mut rx = state.tx.subscribe();

    // Serve history from the in-memory cache — zero latency, no I/O.
    let history_json = {
        let msgs: Vec<ChatMessage> = state.cache.lock().unwrap().iter().cloned().collect();
        serde_json::to_string(&ServerFrame::History { messages: msgs }).unwrap()
    };

    if sender.send(Message::Text(history_json)).await.is_err() {
        return;
    }

    // Task A: forward broadcasts → this client
    let mut send_task = tokio::spawn(async move {
        loop {
            match rx.recv().await {
                Ok(json) => {
                    if sender.send(Message::Text(json)).await.is_err() {
                        break;
                    }
                }
                Err(broadcast::error::RecvError::Lagged(_)) => continue,
                Err(broadcast::error::RecvError::Closed) => break,
            }
        }
    });

    let tx = state.tx.clone();
    let cache = state.cache.clone();
    let mongo = state.mongo.clone();

    // Task B: receive → validate → cache → broadcast → persist (background)
    let mut recv_task = tokio::spawn(async move {
        while let Some(result) = receiver.next().await {
            match result {
                Ok(Message::Text(text)) => {
                    let frame: ClientFrame = match serde_json::from_str(&text) {
                        Ok(f) => f,
                        Err(_) => continue,
                    };

                    let content = frame.content.trim().to_string();
                    if content.is_empty() || content.len() > MAX_CONTENT_LEN {
                        continue;
                    }

                    let address = frame.address.trim().to_string();
                    if !is_valid_eth_address(&address) {
                        tracing::warn!("rejected invalid address: {address}");
                        continue;
                    }

                    let msg = ChatMessage {
                        id: uuid::Uuid::new_v4().to_string(),
                        address,
                        content,
                        timestamp: Utc::now().to_rfc3339(),
                    };

                    // 1. Update the in-memory ring buffer (instant, under lock)
                    {
                        let mut c = cache.lock().unwrap();
                        if c.len() >= MAX_HISTORY {
                            c.pop_front();
                        }
                        c.push_back(msg.clone());
                    }

                    // 2. Broadcast to all connected clients immediately
                    let json =
                        serde_json::to_string(&ServerFrame::Message { message: msg.clone() })
                            .unwrap();
                    let _ = tx.send(json);

                    tracing::debug!("broadcast from {}…: {}", &msg.address[..8], &msg.content);

                    // 3. Persist to MongoDB in a background task — never blocks delivery
                    let mongo_bg = mongo.clone();
                    tokio::spawn(async move {
                        if let Err(e) = mongo_bg.insert_one(&msg).await {
                            tracing::error!("MongoDB persist failed: {e}");
                        }
                    });
                }
                Ok(Message::Close(_)) | Err(_) => break,
                Ok(_) => {}
            }
        }
    });

    tokio::select! {
        _ = &mut send_task => recv_task.abort(),
        _ = &mut recv_task => send_task.abort(),
    }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

async fn fetch_from_mongo(
    col: &Collection<ChatMessage>,
) -> Result<Vec<ChatMessage>, mongodb::error::Error> {
    let mut cursor = col
        .find(doc! {})
        .sort(doc! { "timestamp": -1_i32 })
        .limit(MAX_HISTORY as i64)
        .await?;

    let mut messages: Vec<ChatMessage> = Vec::new();
    while let Some(msg) = cursor.try_next().await? {
        messages.push(msg);
    }
    messages.reverse();
    Ok(messages)
}

fn is_valid_eth_address(address: &str) -> bool {
    let lower = address.to_lowercase();
    lower.starts_with("0x")
        && lower.len() == 42
        && lower[2..].chars().all(|c| c.is_ascii_hexdigit())
}
