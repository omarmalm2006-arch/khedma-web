(() => {
  const script = document.currentScript;
  const footerUrl = script?.dataset.footerUrl;
  const target = document.getElementById(script?.dataset.target || "site-footer");

  if (!footerUrl || !target) return;

  const sourceUrl = new URL(footerUrl, document.baseURI);
  const frontendRoot = new URL("../", sourceUrl);
  const routes = {
    home: new URL("pages/customer/index.html", frontendRoot).href,
    search: new URL("pages/customer/search.html", frontendRoot).href,
    register: new URL("pages/register.html", frontendRoot).href,
    requests: new URL("pages/requests.html", frontendRoot).href,
  };

  fetch(sourceUrl)
    .then((response) => {
      if (!response.ok) throw new Error(`Footer request failed: ${response.status}`);
      return response.text();
    })
    .then((markup) => {
      target.innerHTML = markup;
      target.querySelectorAll("[data-route]").forEach((link) => {
        const route = link.dataset.route;
        if (routes[route]) link.href = routes[route];
      });
    })
    .catch((error) => console.error("Footer load error:", error));
})();
