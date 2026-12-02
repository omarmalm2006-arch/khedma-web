document.addEventListener("DOMContentLoaded", () => {
    const elements = {
        name: document.getElementById("worker-name"),
        phone: document.getElementById("worker-phone"),
        email: document.getElementById("worker-email"),
        profession: document.getElementById("worker-profession"),
        address: document.getElementById("worker-address"),
        experience: document.getElementById("worker-experience"),
        status: document.getElementById("worker-status"),
        note: document.getElementById("worker-note"),
        adminNote: document.getElementById("admin-note"),
        acceptButton: document.getElementById("accept-btn"),
        rejectButton: document.getElementById("reject-btn"),
        pendingButton: document.getElementById("pending-btn"),
        message: document.getElementById("action-message")
    };

    const API_URL = "../../backend/Admin/Get_requests.php";
    const UPDATE_URL = "../../backend/Admin/Update_requests_status.php";

    const workerId = new URLSearchParams(window.location.search).get("id");

    const statusLabels = {
         pending: "قيد المراجعة",
        approved: "مقبول",
        rejected: "مرفوض"

    };

    let worker = null;
    let csrfToken = "";

    function showMessage(message) {
        elements.message.textContent = message;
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
            throw new Error(result.message || "Failed to load worker");
        }

        return result;
    }

    function displayWorker(data) {
        elements.name.textContent = data.full_name || "-";
        elements.phone.textContent = data.phone || "-";
        elements.email.textContent = data.email || "-";
        elements.profession.textContent = data.category || "-";
        elements.address.textContent =
            data.address_details || data.location || "-";

        elements.experience.textContent =
            `${data.experience_years ?? 0} سنوات`;

        elements.status.textContent =
            statusLabels[data.approval_status] || "غير معروف";

        elements.note.textContent =
            data.admin_note || "لا توجد ملاحظات";

        elements.adminNote.value = "";

        elements.acceptButton.disabled =
            data.approval_status === "approved";

        elements.rejectButton.disabled =
            data.approval_status === "rejected";
            elements.pendingButton.disabled =
            data.approval_status === "pending";
    }

    async function loadWorker() {
        try {
            showMessage("جاري تحميل بيانات العامل...");

          const [pendingResult, approvedResult, rejectedResult] =
    await Promise.all([
        getRequests("pending"),
        getRequests("approved"),
        getRequests("rejected")
    ]);

            csrfToken =pendingResult.csrf_token ||
             approvedResult.csrf_token ||
                rejectedResult.csrf_token;

            const workers = [
    ...pendingResult.data,
    ...approvedResult.data,
    ...rejectedResult.data
];

            worker = workers.find(
                item => String(item.id) === workerId
            );

            if (!worker) {
                showMessage("العامل غير موجود.");
                elements.acceptButton.disabled = true;
                elements.rejectButton.disabled = true;
                elements.adminNote.disabled = true;
                return;
            }

            displayWorker(worker);
            showMessage("");

        } catch (error) {
            console.error("Worker loading error:", error);
            showMessage("حدث خطأ أثناء تحميل بيانات العامل.");
        }
    }

    async function updateWorkerStatus(decision) {
        if (!worker || !csrfToken) {
            showMessage("تعذر إرسال القرار. أعد تحميل الصفحة.");
            return;
        }

        const note = elements.adminNote.value.trim();

        if (decision === "rejected" && !note) {
            showMessage("يرجى كتابة سبب الرفض.");
            elements.adminNote.focus();
            return;
        }

        elements.acceptButton.disabled = true;
        elements.rejectButton.disabled = true;
        elements.pendingButton.disabled = true;

        showMessage("جاري إرسال القرار...");

        try {
            const formData = new URLSearchParams();

            formData.append("csrf_token", csrfToken);
            formData.append("id", worker.id);
            formData.append("decision", decision);
            formData.append("note", note);

            const response = await fetch(UPDATE_URL, {
                method: "POST",
                credentials: "same-origin",
                headers: {
                    "Content-Type":
                        "application/x-www-form-urlencoded;charset=UTF-8",
                    "Accept": "application/json"
                },
                body: formData
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(result.message || "Failed to update status");
            }

            worker.approval_status = decision;
            worker.admin_note = note;

            displayWorker(worker);

           const messages = {
    approved: "تم قبول العامل بنجاح.",
    rejected: "تم رفض العامل بنجاح.",
    pending: "تم إرجاع العامل إلى قيد المراجعة."
};

showMessage(messages[decision]);

        } catch (error) {
            console.error("Update status error:", error);

            showMessage(
                error.message || "حدث خطأ أثناء تحديث حالة العامل."
            );

            displayWorker(worker);
        }
    }

    elements.acceptButton.addEventListener("click", () => {
        updateWorkerStatus("approved");
    });

    elements.rejectButton.addEventListener("click", () => {
        updateWorkerStatus("rejected");
    });
    elements.pendingButton.addEventListener("click", () => {
    updateWorkerStatus("pending");
});

    loadWorker();
});