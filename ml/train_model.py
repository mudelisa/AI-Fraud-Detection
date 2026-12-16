import pandas as pd
import joblib
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import classification_report, confusion_matrix
from imblearn.combine import SMOTETomek 

# LOAD DATA
df = pd.read_csv("dataset/creditcard.csv")
X = df.drop("Class", axis=1)
y = df["Class"]

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)

# SMOTETomek ile hem üretip hem temizliyoruz
print("Sınırlar keskinleştiriliyor ve veriler dengeleniyor... ")
smt = SMOTETomek(random_state=42)
X_train_res, y_train_res = smt.fit_resample(X_train, y_train)

# MODEL: Random Forest 
model = RandomForestClassifier(n_estimators=100, random_state=42, n_jobs=-1)
model.fit(X_train_res, y_train_res)

# PREDICT
y_pred = model.predict(X_test)

# RESULTS
print("\n=== FINAL BOSS MODEL (SMOTETomek) SONUÇLARI ===")
print(confusion_matrix(y_test, y_pred))
print(classification_report(y_test, y_pred))

# SAVE
joblib.dump(model, "ml/fraud_detection_model.pkl")
print("\nModel kaydedildi. İşte gerçek kalite!")

import joblib
from xgboost import XGBClassifier

# 1. Modeli tanımlıyoruz (Maliyet duyarlı / Cost-Sensitive yapmak için scale_pos_weight kullanılabilir)
# scale_pos_weight = (Negatif Sınıf Sayısı / Pozitif Sınıf Sayısı) -> Sahtekarlığı agresif yakalamak için
xgb_model = XGBClassifier(
    n_estimators=100, 
    learning_rate=0.1, 
    max_depth=5, 
    scale_pos_weight=3, # Sahtekarlık (1) sınıfına 3 kat daha fazla ağırlık ver dedik
    random_state=42
)

# 2. Modeli SMOTETomek'ten geçen verilerle eğitiyoruz
xgb_model.fit(X_train_res, y_train_res)

# 3. Modeli backend'in okuyabileceği klasöre kaydediyoruz
joblib.dump(xgb_model, 'ml/xgboost_cost_model.pkl')
print("XGBoost modeli başarıyla 'ml/' klasörüne kaydedildi!")