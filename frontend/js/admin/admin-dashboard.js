
document.addEventListener("DOMContentLoaded", async () => {
    const totalRequestsCount = document.getElementById("total-requests-count");
    const acceptedRequestsCount = document.getElementById("accepted-requests-count");
    const rejectedRequestsCount = document.getElementById("rejected-requests-count");

    const API_URL = "../../backend/Admin/Get_requests.php";

    async function getRequests(status) {
        const response = await fetch(
            `${API_URL}?status=${status}`,
            {
                method: "GET",
                credentials: "same-origin",
                headers: {
                    "Accept": "application/json"
                }
            }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.message || "Failed to load requests");
        }

        return result.data;
    }

    async function loadDashboard() {
        try {
            const [approved, rejected] = await Promise.all([
                getRequests("approved"),
                getRequests("rejected")
            ]);

            const total = approved.length + rejected.length;

            totalRequestsCount.textContent = total;
            acceptedRequestsCount.textContent = approved.length;
            rejectedRequestsCount.textContent = rejected.length;

        } catch (error) {
            console.error("Dashboard error:", error);

            totalRequestsCount.textContent = "-";
            acceptedRequestsCount.textContent = "-";
            rejectedRequestsCount.textContent = "-";
        }
    }

    loadDashboard();
});
