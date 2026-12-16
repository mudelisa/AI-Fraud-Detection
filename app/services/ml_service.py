import numpy as np
import joblib
from app import ml_state

def predict_transaction(transaction_data):
    current_model = ml_state.CURRENT_MODEL
    active_pipeline = ml_state.models.get(current_model)

    if active_pipeline is None:
        print(f" {current_model} yüklenemedi! RandomForest fallback kullanılıyor...")
        active_pipeline = joblib.load("ml/fraud_detection_model.pkl")

    data = np.array(transaction_data).reshape(1, -1)

    prediction = active_pipeline.predict(data)[0]
    probability = active_pipeline.predict_proba(data)[0][1]

    risk_score = round(float(probability) * 100, 2)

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
        "model_used": current_model
    }
