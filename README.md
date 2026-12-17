# AI Fraud Detection

A web app that scores credit card transactions with machine learning, blocks the risky ones and sends uncertain ones to manual review.

![Dashboard](docs/dashboard.png)

## Features

- **Risk score:** Every transaction gets a score from 0 to 100 and is labelled LOW, MEDIUM or HIGH.
- **Automatic decision:** Low-risk transactions are approved, medium-risk ones go to review and high-risk ones are blocked.
- **Manual review:** An authorized user approves or blocks pending transactions.
- **Live feed:** New transactions appear on the dashboard instantly through WebSocket.
- **Audit logs:** Logins, decisions and manual actions are recorded.
- **Model selection:** Choose Random Forest or XGBoost on the settings page, and new predictions use the selected model.
- **JWT login**

## Screenshots

| Login | Transactions |
|---|---|
| ![Login](docs/giris.png) | ![Transactions](docs/islemler.png) |

| Threat monitoring | Charts |
|---|---|
| ![Threat monitoring](docs/tehdit-izleme.png) | ![Charts](docs/grafikler.png) |

| Transaction details | Audit logs |
|---|---|
| ![Transaction details](docs/islem-detayi.png) | ![Audit logs](docs/denetim-kayitlari.png) |

| Settings |
|---|
| ![Settings](docs/ayarlar.png) |

## Models

Class imbalance was reduced with SMOTETomek. The results are from the 20% of the data kept for testing.

| Model | Precision | Recall | F1 | False alarms |
|---|---|---|---|---|
| Random Forest + SMOTETomek | 83% | 86% | 0.84 | 17 |
| XGBoost | 69% | 87% | 0.77 | 38 |

Random Forest is the default model because it gives fewer false alarms at a similar recall.

## Technologies

- **Backend:** Python, Flask, Flask-SocketIO, SQLAlchemy, PostgreSQL
- **Machine learning:** scikit-learn, XGBoost, imbalanced-learn
- **Frontend:** React, Vite, Tailwind CSS, Recharts, Framer Motion
- **Setup:** Docker Compose

## Running the app

Docker is required. The app is meant for local use: the `/predict` endpoint does not require a login.

1. Copy `env.example` to `.env` and change the values.
2. Start the app:

   ```bash
   docker compose up --build
   ```

3. In a separate terminal, create the user you will log in with:

   ```bash
   docker compose exec backend python create_db.py
   ```

4. Open http://localhost:5173.

You can send sample transactions with the data in `ml/postman_samples.json`.

## Retraining the model

The trained models are in the `ml/` folder. To retrain, download the [Credit Card Fraud Detection](https://www.kaggle.com/datasets/mlg-ulb/creditcardfraud) dataset from Kaggle, save it as `dataset/creditcard.csv` and run:

```bash
python ml/train_model.py
```

The dataset is not included in this repository because of its size.
