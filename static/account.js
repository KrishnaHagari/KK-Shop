const accountDetails = document.getElementById("account-details");

async function loadCustomerAccount() {
  try {
    const response = await fetch("https://kk-shop-92ql.onrender.com/api/me", {
      method: "GET",
      credentials: "include",
    });

    const data = await response.json();

    if (!response.ok) {
      alert("Please login first!");
      window.location.replace("login.html");
      return;
    }

    accountDetails.innerHTML = "";

    const name = document.createElement("p");
    name.textContent = "Name: " + data.customer.name;

    const email = document.createElement("p");
    email.textContent = "Email: " + data.customer.email;

    accountDetails.appendChild(name);
    accountDetails.appendChild(email);
  } catch (error) {
    console.error("Account Loading Error:", error);
    accountDetails.textContent = "Unable to load account details.";
  }
}

loadCustomerAccount();
