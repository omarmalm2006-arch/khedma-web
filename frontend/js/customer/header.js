document.addEventListener("DOMContentLoaded", async function () {
    const headerContainer = document.getElementById("header-container");
    if (!headerContainer) return;

    const isRequestsPage = window.location.pathname.endsWith("/requests.html");
    const backendBase = isRequestsPage ? "../../backend/" : "../../../backend/";

    try {
        const headerUrl = headerContainer.dataset.headerUrl || "header.html";
        const response = await fetch(headerUrl);
        if (!response.ok) throw new Error("Failed to load header");

        headerContainer.innerHTML = await response.text();

        if (isRequestsPage) {
            headerContainer.querySelectorAll('a[href="index.html"]').forEach(link => {
                link.href = "customer/index.html";
            });
            headerContainer.querySelectorAll('a[href="search.html"]').forEach(link => {
                link.href = "customer/search.html";
            });
            headerContainer.querySelectorAll('a[href="../../pages/requests.html"]').forEach(link => {
                link.href = "requests.html";
            });
            const logo = headerContainer.querySelector(".logo img");
            if (logo) logo.src = "../assets/customer/icons/logo.svg";
        }

        const currentPage = window.location.pathname.split("/").pop();
        headerContainer.querySelectorAll(".nav-links a").forEach(link => {
            link.classList.toggle("active", link.dataset.page === currentPage);
        });

        const authLink = headerContainer.querySelector(".login-button");
        if (!authLink) return;

        const loginUrl = isRequestsPage ? "login.html" : "../login.html";
        authLink.href = loginUrl;

        const sessionResponse = await fetch(`${backendBase}auth/check-session.php`, {
            credentials: "same-origin",
            cache: "no-store"
        });
        const session = await sessionResponse.json();

        if (sessionResponse.ok && session.logged_in === true) {
            if (session.user_role === "customer" && session.user_name) {
                const greeting = document.createElement("span");
                greeting.className = "customer-greeting";
                greeting.innerHTML = '<i class="fa-regular fa-user"></i> أهلاً، ';
                const customerName = document.createElement("strong");
                customerName.textContent = session.user_name;
                greeting.appendChild(customerName);
                authLink.parentNode.insertBefore(greeting, authLink);
            }

            authLink.innerHTML = '<i class="fa-solid fa-right-from-bracket"></i> تسجيل خروج';
            authLink.href = "#logout";

            authLink.addEventListener("click", async function (event) {
                event.preventDefault();
                authLink.style.pointerEvents = "none";
                authLink.textContent = "جاري تسجيل الخروج...";

                try {
                    const csrfResponse = await fetch(`${backendBase}auth/csrf-token.php`, {
                        credentials: "same-origin",
                        cache: "no-store"
                    });
                    const csrfData = await csrfResponse.json();

                    if (!csrfResponse.ok || !csrfData.success || !csrfData.csrf_token) {
                        throw new Error("تعذر الحصول على رمز الأمان.");
                    }

                    const logoutResponse = await fetch(`${backendBase}auth/logout.php`, {
                        method: "POST",
                        credentials: "same-origin",
                        headers: {
                            "X-CSRF-Token": csrfData.csrf_token,
                            "Accept": "application/json"
                        }
                    });
                    const logoutData = await logoutResponse.json();

                    if (!logoutResponse.ok || !logoutData.success) {
                        throw new Error(logoutData.message || "تعذر تسجيل الخروج.");
                    }

                    window.location.href = isRequestsPage ? "customer/index.html" : "index.html";
                } catch (error) {
                    console.error("Logout error:", error);
                    alert(error.message || "حصلت مشكلة أثناء تسجيل الخروج.");
                    authLink.innerHTML = '<i class="fa-solid fa-right-from-bracket"></i> تسجيل خروج';
                    authLink.style.pointerEvents = "";
                }
            });
        }
    } catch (error) {
        console.error("Error loading customer header:", error);
    }
});
