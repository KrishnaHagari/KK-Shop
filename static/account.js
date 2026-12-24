const accountDetails = document.getElementById("account-details");
const myOrders = document.getElementById("my-orders");

async function loadCustomerAccount() {
  try {
    const response = await fetch("/api/me", {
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

    // Load customer orders after login is verified
    await loadCustomerOrders();
  } catch (error) {
    console.error("Account Loading Error:", error);
    accountDetails.textContent = "Unable to load account details.";
  }
}

async function loadCustomerOrders() {
  try {
    const response = await fetch("/api/my-orders", {
      method: "GET",
      credentials: "include",
    });

    const data = await response.json();

    if (!response.ok) {
      myOrders.textContent = data.message || "Unable to load orders.";
      return;
    }

    myOrders.innerHTML = "";

    if (!data.orders || data.orders.length === 0) {
      myOrders.textContent = "No orders yet.";
      return;
    }

    data.orders.forEach((order) => {
      const orderCard = document.createElement("div");
      orderCard.className = "order-card";

      const orderId = document.createElement("h3");
      orderId.textContent = "Order #" + order.id;

      const total = document.createElement("p");
      total.textContent = "Total: ₹" + Number(order.total).toFixed(2);

      const status = document.createElement("p");
      status.textContent = "Order Status: " + order.status;

      const paymentStatus = document.createElement("p");
      paymentStatus.textContent = "Payment: " + order.payment_status;

      const date = document.createElement("p");
      date.textContent =
        "Date: " +
        (order.order_date
          ? new Date(order.order_date).toLocaleString()
          : "Not available");

      const viewDetails = document.createElement("a");

      viewDetails.href =
        "order-details.html?order_id=" + encodeURIComponent(order.id);

      viewDetails.textContent = "View Details";

      viewDetails.className = "view-order-button";

      orderCard.appendChild(orderId);
      orderCard.appendChild(total);
      orderCard.appendChild(status);
      orderCard.appendChild(paymentStatus);
      orderCard.appendChild(date);
      orderCard.appendChild(viewDetails);

      myOrders.appendChild(orderCard);
    });
  } catch (error) {
    console.error("Orders Loading Error:", error);
    myOrders.textContent = "Unable to load your orders.";
  }
}

loadCustomerAccount();
