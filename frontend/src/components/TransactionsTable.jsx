function TransactionsTable({ transactions }) {

  return (
    <div style={{ marginTop: "40px" }}>

      <h2>Recent Transactions</h2>

      <table
        border="1"
        cellPadding="10"
        style={{
          borderCollapse: "collapse",
          width: "100%",
          marginTop: "20px"
        }}
      >

        <thead>
          <tr>
            <th>Transaction ID</th>
            <th>Amount</th>
            <th>Risk Score</th>
            <th>Threat Level</th>
            <th>Fraud</th>
          </tr>
        </thead>

        <tbody>

          {transactions.map((tx) => (

            <tr key={tx.transaction_id}>

              <td>{tx.transaction_id}</td>

              <td>{tx.amount}</td>

              <td>{tx.risk_score}</td>

              <td>{tx.threat_level}</td>

              <td>
                {tx.is_fraud ? "YES" : "NO"}
              </td>

            </tr>

          ))}

        </tbody>

      </table>

    </div>
  );
}

export default TransactionsTable;