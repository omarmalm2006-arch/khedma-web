document.addEventListener("DOMContentLoaded", () => {
    const tableBody = document.getElementById("requests-table-body");
    const statusFilter = document.getElementById("status-filter");

    const API_URL = "../../backend/Admin/Get_requests.php";

    let workers = [];

    const statusLabels = {
         pending: "قيد المراجعة",
        approved: "مقبول",
        rejected: "مرفوض"
    };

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

    async function loadRequests() {
        showMessage("جاري تحميل الطلبات...");

        try {
           const [pending, approved, rejected] = await Promise.all([
    getRequests("pending"),
    getRequests("approved"),
    getRequests("rejected")
]);

workers = [...pending, ...approved, ...rejected];

            filterRequests();

        } catch (error) {
            console.error("Requests loading error:", error);
            showMessage("حدث خطأ أثناء تحميل الطلبات. حاول مرة أخرى.");
        }
    }

    statusFilter.addEventListener("change", filterRequests);

    loadRequests();
});