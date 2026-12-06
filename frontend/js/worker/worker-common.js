(() => {
  "use strict";
  const button = document.getElementById("logoutBtn");
  const nameElement = document.getElementById("workerHeaderName");

  // Show the authenticated worker's name in the shared worker header.
  fetch("../../../backend/auth/check-session.php", {
    credentials: "same-origin",
    cache: "no-store"
  })
    .then(response => {
      if (!response.ok) throw new Error("Session check failed");
      return response.json();
    })
    .then(session => {
      if (session.logged_in !== true || session.user_role !== "worker") {
        window.location.replace("../login.html");
        return;
      }
      if (nameElement) nameElement.textContent = session.user_name || "حساب العامل";
    })
    .catch(error => console.error("Worker header session error:", error));

  if (!button) return;
  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      const response = await fetch("../../../backend/auth/csrf-token.php", { credentials: "same-origin" });
      const data = await response.json();
      if (data.csrf_token) {
        await fetch("../../../backend/auth/logout.php", {
          method: "POST", credentials: "same-origin",
          headers: { "X-CSRF-Token": data.csrf_token }
        });
      }
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      window.location.href = "../login.html";
    }
  });
})();
