const logoutButton = document.getElementById("logout-btn");

logoutButton.addEventListener("click", async function () {
  try {
    const response = await fetch(
      "https://kk-shop-92ql.onrender.com/api/logout",
      {
        method: "POST",
        credentials: "include",
      },
    );

    const data = await response.json();

    if (response.ok) {
      alert(data.message);
      window.location.replace("login.html");
    }
  } catch (error) {
    console.error("Logout Error:", error);
    alert("Logout failed! Please try again.");
  }
});
