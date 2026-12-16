import joblib

CURRENT_MODEL = "rf_smote"
models = {}

try:
    models["rf_smote"] = joblib.load("ml/fraud_detection_model.pkl")
    print("✅ RandomForest başarıyla yüklendi.")
except Exception as e:
    print(f"⚠️ RF yüklenemedi: {e}")

try:
    models["xgb_cost"] = joblib.load("ml/xgboost_cost_model.pkl")
    print("✅ XGBoost başarıyla yüklendi.")
except Exception as e:
    print(f"⚠️ XGBoost yüklenemedi: {e}")
    models["xgb_cost"] = None