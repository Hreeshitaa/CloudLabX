from fastapi import APIRouter, HTTPException

router = APIRouter()

@router.get("/labs/devops/{lab_id}/kubernetes")
def kubernetes_status(lab_id: str):
    from main import active_devops_labs, client

    if lab_id not in active_devops_labs:
        raise HTTPException(status_code=404, detail="DevOps lab not found")

    lab = active_devops_labs[lab_id]

    try:
        container = client.containers.get(lab["container_id"])

        node_result = container.exec_run(
            ["kubectl", "get", "nodes", "--no-headers"]
        )

        pod_result = container.exec_run(
            ["kubectl", "get", "pods", "-A", "--no-headers"]
        )

        nodes = node_result.output.decode(
            "utf-8", errors="replace"
        )

        pods = pod_result.output.decode(
            "utf-8", errors="replace"
        )

        return {
            "status": "running",
            "nodes": nodes,
            "pods": pods
        }

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Kubernetes error: {str(e)}"
        )
