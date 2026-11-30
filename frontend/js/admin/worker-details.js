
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
        message: document.getElementById("action-message")
    };

    const workerId = new URLSearchParams(window.location.search).get("id");

    const worker = workers.find(item => String(item.id) === workerId);

    function showMessage(message) {
        elements.message.textContent = message;
    }

    function displayWorker(data) {
        elements.name.textContent = data.full_name;
        elements.phone.textContent = data.phone;
        elements.email.textContent = data.email;
        elements.profession.textContent = data.category;
        elements.address.textContent = data.location;
        elements.experience.textContent = `${data.experience_years} سنوات`;
        elements.status.textContent =
            statusLabels[data.approval_status] || "غير معروف";
        elements.note.textContent = data.admin_note || "لا توجد ملاحظات";

        elements.adminNote.value = data.admin_note || "";

        const isPending = data.approval_status === "pending";

        elements.acceptButton.disabled = !isPending;
        elements.rejectButton.disabled = !isPending;
        elements.adminNote.disabled = !isPending;
    }

    function updateWorkerStatus(status) {
        if (!worker || worker.approval_status !== "pending") {
            return;
        }

        worker.approval_status = status;
        worker.admin_note = elements.adminNote.value.trim();

        displayWorker(worker);

        showMessage(
            status === "approved"
                ? "تم تحديث الحالة محليًا إلى مقبول. لم يتم إرسالها إلى الخادم."
                : "تم تحديث الحالة محليًا إلى مرفوض. لم يتم إرسالها إلى الخادم."
        );
    }

    if (!worker) {
        showMessage("العامل غير موجود.");

        elements.acceptButton.disabled = true;
        elements.rejectButton.disabled = true;
        elements.adminNote.disabled = true;

        return;
    }

    elements.acceptButton.addEventListener("click", () => {
        updateWorkerStatus("approved");
    });

    elements.rejectButton.addEventListener("click", () => {
        updateWorkerStatus("rejected");
    });

    displayWorker(worker);
});
