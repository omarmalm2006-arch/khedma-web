
document.addEventListener("DOMContentLoaded", () => {
    const logoutButton = document.getElementById("admin-logout-btn");

    if (!logoutButton) {
        return;
    }

    const CSRF_URL = "../../backend/auth/csrf-token.php";
    const LOGOUT_URL = "../../backend/auth/logout.php";
    const LOGIN_URL = "../pages/login.html";

    logoutButton.addEventListener("click", async () => {
        logoutButton.disabled = true;

        try {
            // Get CSRF token
            const csrfResponse = await fetch(CSRF_URL, {
                method: "GET",
                credentials: "same-origin",
                headers: {
                    "Accept": "application/json"
                }
            });

            const csrfResult = await csrfResponse.json();

            if (
                !csrfResponse.ok ||
                !csrfResult.success ||
                !csrfResult.csrf_token
            ) {
                throw new Error("تعذر التحقق من بيانات تسجيل الخروج.");
            }

            // Send logout request
            const logoutResponse = await fetch(LOGOUT_URL, {
                method: "POST",
                credentials: "same-origin",
                headers: {
                    "Accept": "application/json",
                    "X-CSRF-TOKEN": csrfResult.csrf_token
                }
            });

            const logoutResult = await logoutResponse.json();

            if (!logoutResponse.ok || !logoutResult.success) {
                throw new Error(
                    logoutResult.message || "تعذر تسجيل الخروج."
                );
            }

            // Redirect to login page
            window.location.href = LOGIN_URL;

        } catch (error) {
            console.error("Logout error:", error);

            alert(error.message || "حدث خطأ أثناء تسجيل الخروج.");

            logoutButton.disabled = false;
        }
    });
});
