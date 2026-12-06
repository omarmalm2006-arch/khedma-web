
(() => {
    const CHECK_SESSION_URL = "../../backend/auth/check-session.php";
    const LOGIN_URL = "../pages/login.html";

    async function checkSession() {
        try {
            const response = await fetch(CHECK_SESSION_URL, {
                method: "GET",
                credentials: "same-origin",
                cache: "no-store",
                headers: {
                    "Accept": "application/json"
                }
            });

            if (!response.ok) {
                throw new Error("Session check failed");
            }

            const result = await response.json();

            if (
                result.logged_in !== true ||
                result.user_role !== "admin"
            ) {
                window.location.replace(LOGIN_URL);
            }

        } catch (error) {
            console.error("Authentication check error:", error);
            window.location.replace(LOGIN_URL);
        }
    }

    checkSession();

    window.addEventListener("pageshow", (event) => {
        if (event.persisted) {
            checkSession();
        }
    });
})();
