const API_BASE_URL =
  window.location.hostname === "127.0.0.1" ||
  window.location.hostname === "localhost"
    ? "http://127.0.0.1:5000"
    : "";

async function checkAdminSession() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/admin/me`, {
      method: "GET",
      credentials: "include",
    });

    if (!response.ok) {
      window.location.replace("admin-login.html");
      return;
    }

    document.body.style.display = "block";
  } catch (error) {
    console.error("Admin authentication error:", error);
    window.location.replace("admin-login.html");
  }
}

document.body.style.display = "none";
checkAdminSession();

document
  .getElementById("admin-logout-btn")
  ?.addEventListener("click", async function () {
    try {
      const response = await fetch(`${API_BASE_URL}/api/logout`, {
        method: "POST",
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Logout failed!");
      }

      window.location.replace("admin-login.html");
    } catch (error) {
      alert(error.message);
    }
  });
