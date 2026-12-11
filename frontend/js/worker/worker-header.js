(() => {
    "use strict";

    async function loadWorkerHeader() {
        const container = document.getElementById("worker-header-container");

        if (!container) return;

        try {
            const headerUrl = new URL(
                container.dataset.headerUrl || "worker-header.html",
                document.baseURI
            );

            const response = await fetch(headerUrl, {
                cache: "no-cache"
            });

            if (!response.ok) {
                throw new Error("Failed to load worker header.");
            }

            container.innerHTML = await response.text();

            container.querySelectorAll("[href], [src]").forEach(element => {
                ["href", "src"].forEach(attribute => {
                    const value = element.getAttribute(attribute);

                    if (
                        !value ||
                        /^(#|[a-z][a-z\d+.-]*:|\/\/)/i.test(value)
                    ) {
                        return;
                    }

                    element.setAttribute(
                        attribute,
                        new URL(value, headerUrl).href
                    );
                });
            });

            const currentPage = window.location.pathname.split("/").pop();

            container.querySelectorAll("[data-page]").forEach(link => {
                const isActive = link.dataset.page === currentPage;

                link.classList.toggle("active", isActive);

                if (isActive) {
                    link.setAttribute("aria-current", "page");
                } else {
                    link.removeAttribute("aria-current");
                }
            });

            const profileLink = container.querySelector(
                ".worker-profile-icon"
            );

            if (profileLink && currentPage === "worker-profile.html") {
                profileLink.classList.add("active");
                profileLink.setAttribute("aria-current", "page");
            }

            // Mark header as loaded before notifying other scripts.
            container.dataset.loaded = "true";

            document.dispatchEvent(
                new CustomEvent("worker-header-loaded")
            );

        } catch (error) {
            console.error("Worker Header Error:", error);
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", loadWorkerHeader, {
            once: true
        });
    } else {
        loadWorkerHeader();
    }
})();