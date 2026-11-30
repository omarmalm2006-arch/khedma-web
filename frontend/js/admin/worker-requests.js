
document.addEventListener("DOMContentLoaded", () => {
    const tableBody = document.getElementById("requests-table-body");
    const statusFilter = document.getElementById("status-filter");

    function showMessage(message) {
        tableBody.innerHTML = "";

        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = 7;
        cell.className = "empty-state";
        cell.textContent = message;

        row.appendChild(cell);
        tableBody.appendChild(row);
    }

    function displayRequests(data) {
        tableBody.innerHTML = "";

        if (data.length === 0) {
            showMessage("لا توجد طلبات لعرضها حاليًا");
            return;
        }

        data.forEach(request => {
            const row = document.createElement("tr");

            const values = [
                request.full_name,
                request.phone,
                request.category,
                request.location,
                request.experience_years
            ];

            values.forEach(value => {
                const cell = document.createElement("td");
                cell.textContent = value ?? "-";
                row.appendChild(cell);
            });

            const statusCell = document.createElement("td");
            const statusBadge = document.createElement("span");

            statusBadge.className = `status status-${request.approval_status}`;
            statusBadge.textContent =
                statusLabels[request.approval_status] || "غير معروف";

            statusCell.appendChild(statusBadge);
            row.appendChild(statusCell);

            const detailsCell = document.createElement("td");
            const detailsLink = document.createElement("a");

            detailsLink.href =
                `worker-details.html?id=${encodeURIComponent(request.id)}`;

            detailsLink.className = "details-btn";
            detailsLink.textContent = "التفاصيل";

            detailsCell.appendChild(detailsLink);
            row.appendChild(detailsCell);

            tableBody.appendChild(row);
        });
    }

    function filterRequests() {
        const selectedStatus = statusFilter.value;

        const filteredRequests = selectedStatus === "all"
            ? workers
            : workers.filter(
                request => request.approval_status === selectedStatus
            );

        displayRequests(filteredRequests);
    }

    statusFilter.addEventListener("change", filterRequests);

    displayRequests(workers);
});
