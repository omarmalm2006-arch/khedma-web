(() => {
  "use strict";
  const button = document.getElementById("logoutBtn");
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
