import numpy as np
import joblib
from app.ml_state import CURRENT_MODEL, models

def predict_transaction(transaction_data):
    active_pipeline = models.get(CURRENT_MODEL)

    if active_pipeline is None:
        print(f" {CURRENT_MODEL} yüklenemedi! RandomForest fallback kullanılıyor...")
        active_pipeline = joblib.load("ml/fraud_detection_model.pkl")

    data = np.array(transaction_data).reshape(1, -1)

    prediction = active_pipeline.predict(data)[0]
    probability = active_pipeline.predict_proba(data)[0][1]

    risk_score = round(probability * 100, 2)

    if risk_score < 30:
        threat_level = "LOW"
    elif risk_score < 70:
        threat_level = "MEDIUM"
    else:
        threat_level = "HIGH"

    return {
        "prediction": int(prediction),
        "risk_score": risk_score,
        "threat_level": threat_level,
        "model_used": CURRENT_MODEL
    }