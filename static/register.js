let registerForm = document.getElementById("register-form");

registerForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  let name = document.getElementById("register-name").value.trim();
  let email = document.getElementById("register-email").value.trim();
  let password = document.getElementById("register-password").value;

  try {
    console.time("Registration Time");
    let response = await fetch(
      "https://kk-shop-92ql.onrender.com/api/register",
      {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          name: name,
          email: email,
          password: password,
        }),
      },
    );

    let data = await response.json();

    console.timeEnd("Registration Time");

    alert(data.message);

    if (response.ok) {
      registerForm.reset();
      window.location.href = "login.html";
    }
  } catch (error) {
    console.error("Registration Error:", error);

    alert("Registration failed! Please try again.");
  }
});
