
document.addEventListener("DOMContentLoaded", () => {
    const totalRequestsCount = document.getElementById("total-requests-count");
    const acceptedRequestsCount = document.getElementById("accepted-requests-count");
    const rejectedRequestsCount = document.getElementById("rejected-requests-count");
    const pendingRequestsCount = document.getElementById("pending-requests-count");

    function updateDashboardCounts(requests) {
        const total = requests.length;

        const accepted = requests.filter(
            request => request.approval_status === "approved"
        ).length;

        const rejected = requests.filter(
            request => request.approval_status === "rejected"
        ).length;

        const pending = requests.filter(
            request => request.approval_status === "pending"
        ).length;

        totalRequestsCount.textContent = total;
        acceptedRequestsCount.textContent = accepted;
        rejectedRequestsCount.textContent = rejected;
        pendingRequestsCount.textContent = pending;
    }

    updateDashboardCounts(workers);
});
