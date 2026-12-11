
(() => {
    "use strict";

    console.log("WORKER COMMON FILE IS RUNNING");

    // Resolve paths relative to this script.
    const scriptUrl = document.currentScript.src;
    const backendUrl = new URL("../../../backend/", scriptUrl);
    const loginUrl = new URL("../../pages/login.html", scriptUrl);

    let isLoggingOut = false;

    // Update worker name after the header is loaded.
    function updateWorkerHeaderName(session) {
        const container = document.getElementById(
            "worker-header-container"
        );

        if (!container) {
            console.warn("Worker header container was not found.");
            return;
        }

        function updateName() {
            const nameElement = document.getElementById(
                "workerHeaderName"
            );

            if (!nameElement) {
                console.warn("Worker header name element was not found.");
                return;
            }

            nameElement.textContent =
                session.user_name || "حساب العامل";
        }

        // Header is already loaded.
        if (container.dataset.loaded === "true") {
            updateName();
            return;
        }

        // Wait until the header finishes loading.
        document.addEventListener(
            "worker-header-loaded",
            updateName,
            { once: true }
        );
    }

    // Check worker authentication.
    async function checkWorkerSession() {
        console.log("Checking worker session...");

        try {
            const response = await fetch(
                new URL("auth/check-session.php", backendUrl),
                {
                    credentials: "same-origin",
                    cache: "no-store"
                }
            );

            if (!response.ok) {
                throw new Error(
                    "Session check failed: " + response.status
                );
            }

            const session = await response.json();

            console.log("Worker session:", session);

            if (
                session.logged_in !== true ||
                session.user_role !== "worker"
            ) {
                window.location.replace(loginUrl.href);
                return;
            }

            // Update the name after the header is loaded.
            updateWorkerHeaderName(session);

        } catch (error) {
            console.error("Worker session error:", error);
        }
    }

    // Logout handler using event delegation.
    document.addEventListener("click", async (event) => {

        const target = event.target;

        if (!(target instanceof Element)) return;

        const button = target.closest("#logoutBtn");

        if (!button) return;

        console.log("LOGOUT BUTTON CLICKED");

        if (isLoggingOut || button.disabled) return;

        event.preventDefault();

        isLoggingOut = true;
        button.disabled = true;

        try {
            console.log("Logout started");

            // Get CSRF token.
            const csrfResponse = await fetch(
                new URL("auth/csrf-token.php", backendUrl),
                {
                    credentials: "same-origin",
                    cache: "no-store"
                }
            );

            console.log("CSRF status:", csrfResponse.status);

            if (!csrfResponse.ok) {
                throw new Error("Failed to get CSRF token");
            }

            const csrfData = await csrfResponse.json();

            if (!csrfData.csrf_token) {
                throw new Error("CSRF token is missing");
            }

            // Send logout request.
            const logoutResponse = await fetch(
                new URL("auth/logout.php", backendUrl),
                {
                    method: "POST",
                    credentials: "same-origin",
                    headers: {
                        "X-CSRF-Token": csrfData.csrf_token
                    }
                }
            );

            console.log("Logout status:", logoutResponse.status);

            if (!logoutResponse.ok) {
                throw new Error("Logout request failed");
            }

            const logoutData = await logoutResponse.json();

            console.log("Logout response:", logoutData);

            if (logoutData.success !== true) {
                throw new Error(
                    logoutData.message || "Logout failed"
                );
            }

            console.log("Logout successful. Redirecting...");

            window.location.replace(loginUrl.href);

        } catch (error) {
            console.error("Logout error:", error);

            alert("حصل خطأ أثناء تسجيل الخروج. راجعي Console.");

            button.disabled = false;
            isLoggingOut = false;
        }
    });

    // Start session check.
    checkWorkerSession();

})();
