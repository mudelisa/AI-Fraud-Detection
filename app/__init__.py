import os
from datetime import timedelta
from flask import Flask, request, jsonify # --- EKLEME: request ve jsonify buraya eklendi ---
from flask_sqlalchemy import SQLAlchemy
from config import Config
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from flask_socketio import SocketIO
import joblib # --- EKLEME: Yapay zeka modellerini yüklemek için eklendi ---

# 1. Eklentilerin Tanımlanması
db = SQLAlchemy()
socketio = SocketIO(
    cors_allowed_origins="*",
    async_mode="eventlet"
)
# --- EKLEME: GLOBAL MODEL DEĞİŞKENLERİ ---
# Sistem ilk açıldığında varsayılan olarak RandomForest aktif olacak
# CURRENT_MODEL = "rf_smote"
# models = {}

# try:
#     # Sunucu açılırken hata verip tamamen kapanmasın diye iki yüklemeyi de ayrı try'lara alabiliriz
#     try:
#         models["rf_smote"] = joblib.load("ml/fraud_detection_model.pkl")
#         print(" RandomForest başarıyla yüklendi.")
#     except Exception as e:
#         print(f" RF yüklenemedi: {e}")

#     try:
#         models["xgb_cost"] = joblib.load("ml/xgboost_cost_model.pkl")
#         print(" XGBoost başarıyla yüklendi.")
#     except Exception as e:
#         print(f" XGBoost yüklenemedi: {e}")
#         models["xgb_cost"] = None # Yoksa boş kalsın

# except Exception as e:
#     print(f"Genel model yükleme hatası: {e}")

def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    # 2. CORS Ayarları
    CORS(app, resources={
        r"/*": {
        "origins": [
            "http://localhost:5173", 
            "http://localhost:5174", 
            "http://127.0.0.1:5174",
            "http://127.0.0.1:5173"
            ],
            "methods": ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
            "allow_headers": ["Content-Type", "Authorization", "Access-Control-Allow-Credentials"],
            "expose_headers": ["Content-Type", "Authorization"]
        }
        }, supports_credentials=True)

    # 3. JWT Konfigürasyonları
    app.config["JWT_SECRET_KEY"] = os.getenv("JWT_SECRET_KEY", "super-secret-cyber-key")
    app.config["JWT_ACCESS_TOKEN_EXPIRES"] = timedelta(days=1)
    
    # 4. Eklentilerin Uygulamaya Bağlanması (init_app)
    db.init_app(app)
    JWTManager(app)      
    socketio.init_app(app)

    from app.routes.audit import audit_bp
    app.register_blueprint(audit_bp)

    # 5. Modeller ve Rota (Blueprint) Kayıtları
    from app.models.transaction import Transaction
    from app.models.user import User

    from app.routes.transactions import transactions_bp
    app.register_blueprint(transactions_bp)

    from app.routes.stats import stats_bp
    app.register_blueprint(stats_bp)

    from app.routes.predict import predict_bp
    app.register_blueprint(predict_bp)

    from app.routes.auth import auth_bp
    app.register_blueprint(auth_bp, url_prefix='/auth')
    
    with app.app_context():
        db.create_all()
        print(" Veritabanı tabloları oluşturuldu.")

    # --- EKLEME: REACT'TEN GELEN MODEL DEĞİŞTİRME İSTEĞİNİ DİNLEYEN YENİ ROTA ---
    @app.route("/api/change-model", methods=["POST"])
    def change_model():
        import app.ml_state as ml_state

        data = request.get_json()
        new_model = data.get("model")

        if new_model in ["rf_smote", "xgb_cost"]:
            ml_state.CURRENT_MODEL = new_model
            print(f"⚙️ Aktif model değiştirildi: {ml_state.CURRENT_MODEL}")
            return jsonify({
                "status": "success",
                "active_model": ml_state.CURRENT_MODEL
            }), 200

        return jsonify({"status": "error", "message": "Geçersiz model seçimi"}), 400
    @app.route("/")
    def home():
        return "AI Financial Threat Detection System"

    return app