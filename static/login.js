let loginForm = document.getElementById("login-form");

loginForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  let email = document.getElementById("login-email").value.trim();
  let password = document.getElementById("login-password").value;

  try {
    let response = await fetch("https://kk-shop-92ql.onrender.com/api/login", {
      credentials: "include",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: email,
        password: password,
      }),
    });

    let data = await response.json();

    alert(data.message);

    if (response.ok) {
      loginForm.reset();
      window.location.href = "shop.html";
    }
  } catch (error) {
    console.error("Login Error:", error);
    alert("Login failed! Please try again.");
  }
});
