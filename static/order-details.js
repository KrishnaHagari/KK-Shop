const orderInfo = document.getElementById("order-info");
const orderItems = document.getElementById("order-items");
const orderTracking = document.getElementById("order-tracking");

const params = new URLSearchParams(window.location.search);
const orderId = params.get("order_id");

function createElement(tag, className, text) {
  const element = document.createElement(tag);

  if (className) {
    element.className = className;
  }

  if (text !== undefined) {
    element.textContent = text;
  }

  return element;
}

async function loadOrderDetails() {
  try {
    if (!orderId || !/^\d+$/.test(orderId)) {
      throw new Error("Invalid order ID!");
    }

    const response = await fetch(`/api/my-orders/${orderId}`, {
      method: "GET",
      credentials: "include",
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to load order details!");
    }

    displayOrder(data.order);
    displayOrderItems(data.items);
    displayOrderTracking(data.order.status);
  } catch (error) {
    console.error("Order Details Error:", error);

    orderInfo.textContent = error.message;
    orderItems.textContent = "Unable to load products.";
    orderTracking.textContent = "Tracking unavailable.";
  }
}

function displayOrder(order) {
  orderInfo.innerHTML = "";

  const details = [
    ["Order ID", "#" + order.id],
    ["Customer", order.customer_name],
    ["Total", "₹" + Number(order.total).toFixed(2)],
    ["Order Status", order.status],
    ["Payment Status", order.payment_status],
    [
      "Order Date",
      order.order_date
        ? new Date(order.order_date).toLocaleString()
        : "Not available",
    ],
  ];

  details.forEach(([label, value]) => {
    const row = createElement("p", "detail-row");

    row.appendChild(createElement("strong", "", label + ": "));
    row.appendChild(document.createTextNode(value));

    orderInfo.appendChild(row);
  });
}

function displayOrderItems(items) {
  orderItems.innerHTML = "";

  if (!items || items.length === 0) {
    orderItems.textContent = "No product details available.";
    return;
  }

  items.forEach((item) => {
    const card = createElement("div", "item-card");

    card.appendChild(createElement("h3", "", item.product_name));

    card.appendChild(
      createElement("p", "", "Price: ₹" + Number(item.price).toFixed(2)),
    );

    card.appendChild(createElement("p", "", "Quantity: " + item.quantity));

    card.appendChild(
      createElement("p", "", "Subtotal: ₹" + Number(item.subtotal).toFixed(2)),
    );

    orderItems.appendChild(card);
  });
}

function displayOrderTracking(status) {
  orderTracking.innerHTML = "";

  const stages = ["Pending", "Processing", "Shipped", "Delivered"];

  const currentIndex = stages.indexOf(status);

  if (currentIndex === -1) {
    orderTracking.textContent = "Current order status: " + status;
    return;
  }

  const timeline = createElement("div", "timeline");

  stages.forEach((stage, index) => {
    const step = createElement("div", "timeline-step");

    if (index <= currentIndex) {
      step.classList.add("completed");
    }

    const circle = createElement(
      "div",
      "timeline-circle",
      index <= currentIndex ? "✓" : String(index + 1),
    );

    const label = createElement("p", "timeline-label", stage);

    step.appendChild(circle);
    step.appendChild(label);

    timeline.appendChild(step);
  });

  orderTracking.appendChild(timeline);
}

loadOrderDetails();
