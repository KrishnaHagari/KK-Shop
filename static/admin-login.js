const API_BASE_URL =
  window.location.hostname === "127.0.0.1" ||
  window.location.hostname === "localhost"
    ? "http://127.0.0.1:5000"
    : "";

const loginForm = document.getElementById("admin-login-form");
const loginMessage = document.getElementById("login-message");
const loginButton = document.getElementById("login-button");

loginForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  const username = document.getElementById("username").value.trim();
  const password = document.getElementById("password").value;

  loginButton.disabled = true;
  loginButton.textContent = "LOGGING IN...";
  loginMessage.textContent = "";

  try {
    const response = await fetch(`${API_BASE_URL}/api/admin/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify({ username, password }),
    });

    const text = await response.text();
    const data = text ? JSON.parse(text) : {};

    if (!response.ok) {
      throw new Error(data.message || `Login failed: ${response.status}`);
    }

    loginMessage.style.color = "#4caf50";
    loginMessage.textContent = "Login successful!";

    window.location.replace("admin.html");
  } catch (error) {
    loginMessage.style.color = "#ff6b6b";
    loginMessage.textContent = error.message;
    console.error("Admin Login Error:", error);
  } finally {
    loginButton.disabled = false;
    loginButton.textContent = "LOGIN";
  }
});
