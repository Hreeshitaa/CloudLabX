import { useEffect, useState } from "react";

export default function KubernetesDashboard({ labId }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadKubernetes = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `http://127.0.0.1:8000/labs/devops/${labId}/kubernetes`
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.detail || "Unable to connect to Kubernetes"
        );
      }

      setData(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadKubernetes();
  }, [labId]);

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f5f7fb",
        padding: "40px",
        fontFamily: "Arial, sans-serif"
      }}
    >
      <div
        style={{
          maxWidth: "1100px",
          margin: "0 auto"
        }}
      >
        <h1>? Kubernetes Dashboard</h1>

        <p style={{ color: "#666", marginBottom: "30px" }}>
          CloudLabX DevOps Kubernetes Environment
        </p>

        {loading && (
          <div
            style={{
              background: "white",
              padding: "25px",
              borderRadius: "12px"
            }}
          >
            Connecting to Kubernetes...
          </div>
        )}

        {error && (
          <div
            style={{
              background: "#fff1f1",
              padding: "20px",
              borderRadius: "12px",
              color: "#b00020",
              marginBottom: "20px"
            }}
          >
            ? {error}
          </div>
        )}

        {data && (
          <>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(2, 1fr)",
                gap: "20px",
                marginBottom: "25px"
              }}
            >
              <div
                style={{
                  background: "white",
                  padding: "25px",
                  borderRadius: "14px",
                  boxShadow: "0 4px 15px rgba(0,0,0,0.06)"
                }}
              >
                <h3>Cluster Status</h3>

                <p
                  style={{
                    color: "green",
                    fontWeight: "bold",
                    fontSize: "20px"
                  }}
                >
                  ? RUNNING
                </p>
              </div>

              <div
                style={{
                  background: "white",
                  padding: "25px",
                  borderRadius: "14px",
                  boxShadow: "0 4px 15px rgba(0,0,0,0.06)"
                }}
              >
                <h3>Lab ID</h3>
                <p>{labId}</p>
              </div>
            </div>

            <div
              style={{
                background: "white",
                padding: "25px",
                borderRadius: "14px",
                marginBottom: "25px",
                boxShadow: "0 4px 15px rgba(0,0,0,0.06)"
              }}
            >
              <h2>?? Nodes</h2>

              <pre
                style={{
                  background: "#111827",
                  color: "#e5e7eb",
                  padding: "20px",
                  borderRadius: "10px",
                  overflowX: "auto"
                }}
              >
                {data.nodes || "No nodes found"}
              </pre>
            </div>

            <div
              style={{
                background: "white",
                padding: "25px",
                borderRadius: "14px",
                marginBottom: "25px",
                boxShadow: "0 4px 15px rgba(0,0,0,0.06)"
              }}
            >
              <h2>?? Pods</h2>

              <pre
                style={{
                  background: "#111827",
                  color: "#e5e7eb",
                  padding: "20px",
                  borderRadius: "10px",
                  overflowX: "auto"
                }}
              >
                {data.pods || "No pods found"}
              </pre>
            </div>

            <button
              onClick={loadKubernetes}
              style={{
                padding: "12px 24px",
                border: "none",
                borderRadius: "8px",
                cursor: "pointer",
                fontSize: "16px"
              }}
            >
              ?? Refresh Kubernetes
            </button>
          </>
        )}
      </div>
    </div>
  );
}
