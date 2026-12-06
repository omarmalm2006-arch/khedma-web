
document.addEventListener("DOMContentLoaded", async () => {
    const totalRequestsCount = document.getElementById("total-requests-count");
    const pendingRequestsCount = document.getElementById("pending-requests-count");
    const acceptedRequestsCount = document.getElementById("accepted-requests-count");
    const rejectedRequestsCount = document.getElementById("rejected-requests-count");

    const API_URL = "../../../backend/Admin/Get_requests.php?status=all";

    async function loadDashboard() {
        try {
            const response = await fetch(API_URL, {
                method: "GET",
                credentials: "same-origin",
                headers: {
                    "Accept": "application/json"
                }
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(result.message || "Failed to load requests");
            }

            const requests = result.data;

            const pendingCount = requests.filter(
                request => request.approval_status === "pending"
            ).length;

            const approvedCount = requests.filter(
                request => request.approval_status === "approved"
            ).length;

            const rejectedCount = requests.filter(
                request => request.approval_status === "rejected"
            ).length;

            totalRequestsCount.textContent = requests.length;
            pendingRequestsCount.textContent = pendingCount;
            acceptedRequestsCount.textContent = approvedCount;
            rejectedRequestsCount.textContent = rejectedCount;

        } catch (error) {
            console.error("Dashboard error:", error);

            totalRequestsCount.textContent = "-";
            pendingRequestsCount.textContent = "-";
            acceptedRequestsCount.textContent = "-";
            rejectedRequestsCount.textContent = "-";
        }
    }

    loadDashboard();
});

