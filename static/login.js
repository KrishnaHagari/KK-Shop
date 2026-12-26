const LOGIN_API_BASE_URL =
  window.location.hostname === "127.0.0.1" ||
  window.location.hostname === "localhost"
    ? "http://127.0.0.1:5000"
    : "";
let loginForm = document.getElementById("login-form");

loginForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  let email = document.getElementById("login-email").value.trim();
  let password = document.getElementById("login-password").value;

  try {
    console.time("LOGIN API TIME");

    fetch(`${LOGIN_API_BASE_URL}/api/login`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: email,
        password: password,
      }),
    });

    let data = await response.json();

    console.timeEnd("LOGIN API TIME");

    alert(data.message);

    if (response.ok) {
      loginForm.reset();
      window.location.href = "shop.html";
    }
  } catch (error) {
    console.timeEnd("LOGIN API TIME");

    console.error("Login Error:", error);
    alert("Login failed! Please try again.");
  }
});
