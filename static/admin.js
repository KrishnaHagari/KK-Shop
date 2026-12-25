console.log("KK Admin Dashboard Loaded");

const ADMIN_API_BASE_URL =
  window.location.hostname === "127.0.0.1" ||
  window.location.hostname === "localhost"
    ? "http://127.0.0.1:5000"
    : "";

// ==========================================
// API HELPER
// ==========================================

async function adminFetch(endpoint, options = {}) {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    credentials: "include",
    headers: {
      ...(options.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || `Request failed: ${response.status}`);
  }

  return data;
}

function escapeHTML(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[char],
  );
}

// ==========================================
// CATEGORIES
// ==========================================

let categories = JSON.parse(localStorage.getItem("kkCategories")) || [
  "Men",
  "Women",
  "Kids",
];

let adminProducts = [];
let adminOrders = [];

function addCategory() {
  const input = document.getElementById("new-category");
  const newCategory = input.value.trim();

  if (!newCategory) {
    alert("Please enter a category!");
    return;
  }

  if (categories.some((c) => c.toLowerCase() === newCategory.toLowerCase())) {
    alert("Category already exists!");
    return;
  }

  categories.push(newCategory);
  localStorage.setItem("kkCategories", JSON.stringify(categories));

  displayCategories();
  displayManageCategories();

  input.value = "";
  alert("Category added successfully!");
}

function displayCategories() {
  const select = document.getElementById("product-category");

  select.innerHTML = '<option value="">Select Category</option>';

  categories.forEach((category) => {
    const option = document.createElement("option");
    option.value = category;
    option.textContent = category;
    select.appendChild(option);
  });
}

function toggleCategoryManager() {
  const manager = document.getElementById("category-manager-list");

  manager.style.display = manager.style.display === "none" ? "block" : "none";

  if (manager.style.display === "block") {
    displayManageCategories();
  }
}

function displayManageCategories() {
  const manager = document.getElementById("category-manager-list");
  manager.innerHTML = "";

  categories.forEach((category) => {
    const row = document.createElement("div");

    const name = document.createElement("span");
    name.textContent = category;

    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Remove";
    button.addEventListener("click", () => deleteCategory(category));

    row.append(name, button);
    manager.appendChild(row);
  });
}

function deleteCategory(categoryName) {
  if (adminProducts.some((p) => p.category === categoryName)) {
    alert("This category has products. Change their category first!");
    return;
  }

  if (!confirm(`Are you sure you want to delete ${categoryName}?`)) {
    return;
  }

  categories = categories.filter((c) => c !== categoryName);

  localStorage.setItem("kkCategories", JSON.stringify(categories));

  displayCategories();
  displayManageCategories();

  alert("Category deleted successfully!");
}

// ==========================================
// PRODUCT FILTERS
// ==========================================

const productSearch = document.getElementById("product-search");
const productStatusFilter = document.getElementById("product-search-filter");
const productSort = document.getElementById("product-sort");

productSearch.addEventListener("input", displayAdminProducts);
productStatusFilter.addEventListener("change", displayAdminProducts);
productSort.addEventListener("change", displayAdminProducts);

// ==========================================
// ORDER FILTERS
// ==========================================

const orderSearch = document.getElementById("order-search");
const orderStatusFilter = document.getElementById("order-status-filter");

orderSearch.addEventListener("input", displayAdminOrders);
orderStatusFilter.addEventListener("change", displayAdminOrders);

// ==========================================
// LOAD PRODUCTS FROM DATABASE
// ==========================================

async function loadAdminProductsFromBackend() {
  try {
    const data = await adminFetch("/api/products");

    adminProducts = data.products || [];

    // Load product images separately
    try {
      const imageData = await adminFetch("/api/products/images");

      const imageMap = new Map(
        (imageData.images || []).map((item) => [item.id, item.image]),
      );

      adminProducts.forEach((product) => {
        product.image = imageMap.get(product.id) || "";
      });
    } catch (imageError) {
      console.error("Product image loading error:", imageError);
    }

    displayAdminProducts();

    console.log("Products loaded from database:", adminProducts);
  } catch (error) {
    console.error("Product Loading Error:", error);
    alert(error.message);
  }
}

// ==========================================
// DISPLAY PRODUCTS AND DASHBOARD
// ==========================================

function displayAdminProducts() {
  const totalProducts = adminProducts.length;

  const availableStock = adminProducts.reduce(
    (total, product) => total + Number(product.stock || 0),
    0,
  );

  const lowStockCount = adminProducts.filter(
    (p) => p.stock > 0 && p.stock <= 5,
  ).length;

  const outStockCount = adminProducts.filter((p) => p.stock === 0).length;

  document.getElementById("total-products").innerText = totalProducts;
  document.getElementById("available-stock").innerText = availableStock;
  document.getElementById("low-stock-count").innerText = lowStockCount;
  document.getElementById("out-stock-count").innerText = outStockCount;

  // Dashboard order counts
  document.getElementById("total-orders").innerText = adminOrders.length;

  document.getElementById("pending-orders").innerText = adminOrders.filter(
    (o) => o.status === "Pending",
  ).length;

  document.getElementById("processing-orders").innerText = adminOrders.filter(
    (o) => o.status === "Processing",
  ).length;

  document.getElementById("shipped-orders").innerText = adminOrders.filter(
    (o) => o.status === "Shipped",
  ).length;

  document.getElementById("delivered-orders").innerText = adminOrders.filter(
    (o) => o.status === "Delivered",
  ).length;

  const productList = document.getElementById("admin-product-list");
  productList.innerHTML = "";

  const searchText = productSearch.value.toLowerCase();
  const selectedStatus = productStatusFilter.value;

  let filteredProducts = adminProducts.filter((product) => {
    const matchesSearch =
      product.name.toLowerCase().includes(searchText) ||
      (product.category || "").toLowerCase().includes(searchText);

    let matchesStatus = true;

    if (selectedStatus === "in-stock") {
      matchesStatus = product.stock > 5;
    } else if (selectedStatus === "low-stock") {
      matchesStatus = product.stock > 0 && product.stock <= 5;
    } else if (selectedStatus === "out-stock") {
      matchesStatus = product.stock === 0;
    }

    return matchesSearch && matchesStatus;
  });

  const sortOrder = productSort.value;

  if (sortOrder === "price-low") {
    filteredProducts.sort((a, b) => a.price - b.price);
  } else if (sortOrder === "price-high") {
    filteredProducts.sort((a, b) => b.price - a.price);
  } else if (sortOrder === "stock-low") {
    filteredProducts.sort((a, b) => a.stock - b.stock);
  } else if (sortOrder === "stock-high") {
    filteredProducts.sort((a, b) => b.stock - a.stock);
  }

  filteredProducts.forEach((product) => {
    const index = adminProducts.indexOf(product);

    let status = "In Stock";
    let statusClass = "in-stock";

    if (product.stock === 0) {
      status = "Out of Stock";
      statusClass = "out-stock";
    } else if (product.stock <= 5) {
      status = "Low Stock";
      statusClass = "low-stock";
    }

    const imageHTML = product.image
      ? `<img src="${escapeHTML(product.image)}"
          width="60" height="60"
          style="object-fit:cover;">`
      : "No Image";

    productList.innerHTML += `
      <tr>
        <td>${escapeHTML(product.name)}</td>
        <td>${imageHTML}</td>
        <td>₹${Number(product.price).toFixed(2)}</td>
        <td>${product.stock}</td>
        <td class="${statusClass}">${status}</td>
        <td>${escapeHTML(product.category || "Uncategorized")}</td>
        <td>
          <button onclick="editProduct(${index})">Edit</button>

          <button onclick="deleteProduct(${index})">Delete</button>

          <button onclick="updateStock(${index}, 1)">Stock +</button>

          <button onclick="updateStock(${index}, -1)">Stock -</button>

          <button onclick="setStock(${index})">Update Stock</button>
        </td>
      </tr>
    `;
  });

  if (!filteredProducts.length) {
    productList.innerHTML = `
      <tr><td colspan="7">No Products Found</td></tr>
    `;
  }
}

// ==========================================
// UPDATE PRODUCT IN DATABASE
// ==========================================

async function saveProductChanges(product) {
  return await adminFetch(`/api/products/${product.id}`, {
    method: "PUT",
    body: JSON.stringify({
      name: product.name,
      price: product.price,
      stock: product.stock,
      category: product.category,
      description: product.description || "",
    }),
  });
}

// ==========================================
// STOCK MANAGEMENT
// ==========================================

async function updateStock(index, change) {
  const product = adminProducts[index];

  const newStock = Number(product.stock) + change;

  if (newStock < 0) {
    alert("Stock cannot be negative!");
    return;
  }

  const oldStock = product.stock;
  product.stock = newStock;

  try {
    await saveProductChanges(product);
    displayAdminProducts();
  } catch (error) {
    product.stock = oldStock;
    displayAdminProducts();
    alert(error.message);
  }
}

async function setStock(index) {
  const product = adminProducts[index];

  const input = prompt("Enter New Stock Quantity:", product.stock);

  if (input === null || input.trim() === "") {
    return;
  }

  const newStock = Number(input);

  if (!Number.isInteger(newStock) || newStock < 0) {
    alert("Please enter a valid stock quantity!");
    return;
  }

  const oldStock = product.stock;
  product.stock = newStock;

  try {
    await saveProductChanges(product);
    displayAdminProducts();
    alert("Stock updated successfully!");
  } catch (error) {
    product.stock = oldStock;
    displayAdminProducts();
    alert(error.message);
  }
}

// ==========================================
// ADD PRODUCT
// ==========================================

const productForm = document.getElementById("product-form");

productForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  const imageInput = document.getElementById("product-image");
  const selectedImage = imageInput.files[0];

  if (!selectedImage || !selectedImage.type.startsWith("image/")) {
    alert("Please select a valid product image!");
    return;
  }

  const productName = document.getElementById("product-name").value.trim();
  const description = document
    .getElementById("product-description")
    .value.trim();
  const productPrice = Number(document.getElementById("product-price").value);
  const productStock = Number(document.getElementById("product-stock").value);
  const productCategory = document.getElementById("product-category").value;

  if (
    !productName ||
    !productCategory ||
    !Number.isFinite(productPrice) ||
    productPrice <= 0 ||
    !Number.isInteger(productStock) ||
    productStock < 0
  ) {
    alert("Please enter valid product details!");
    return;
  }

  if (
    adminProducts.some(
      (p) => p.name.toLowerCase() === productName.toLowerCase(),
    )
  ) {
    alert("Product already exists!");
    return;
  }

  const reader = new FileReader();

  reader.onload = async function () {
    const newProduct = {
      name: productName,
      price: productPrice,
      stock: productStock,
      category: productCategory,
      description: description,
      image: reader.result,
    };

    try {
      const data = await adminFetch("/api/products", {
        method: "POST",
        body: JSON.stringify(newProduct),
      });

      newProduct.id = data.id;

      await loadAdminProductsFromBackend();

      productForm.reset();

      alert("Product added successfully!");
    } catch (error) {
      console.error("Product Error:", error);
      alert(error.message);
    }
  };

  reader.readAsDataURL(selectedImage);
});

// ==========================================
// EDIT PRODUCT
// ==========================================

async function editProduct(index) {
  const product = adminProducts[index];

  const newName = prompt("Enter Product Name:", product.name);
  if (newName === null) return;

  const newPrice = prompt("Enter Product Price:", product.price);
  if (newPrice === null) return;

  const newStock = prompt("Enter Product Stock:", product.stock);
  if (newStock === null) return;

  const newCategory = prompt("Enter Product Category:", product.category);
  if (newCategory === null) return;

  const cleanName = newName.trim();
  const cleanCategory = newCategory.trim();
  const price = Number(newPrice);
  const stock = Number(newStock);

  if (
    !cleanName ||
    !cleanCategory ||
    !Number.isFinite(price) ||
    price <= 0 ||
    !Number.isInteger(stock) ||
    stock < 0
  ) {
    alert("Please enter valid product details!");
    return;
  }

  if (
    adminProducts.some(
      (p) =>
        p.id !== product.id && p.name.toLowerCase() === cleanName.toLowerCase(),
    )
  ) {
    alert("Another product already uses this name!");
    return;
  }

  const oldProduct = { ...product };

  product.name = cleanName;
  product.price = price;
  product.stock = stock;
  product.category = cleanCategory;

  try {
    await saveProductChanges(product);

    if (!categories.includes(cleanCategory)) {
      categories.push(cleanCategory);
      localStorage.setItem("kkCategories", JSON.stringify(categories));
      displayCategories();
    }

    displayAdminProducts();
    alert("Product updated successfully!");
  } catch (error) {
    Object.assign(product, oldProduct);
    displayAdminProducts();
    alert(error.message);
  }
}

// ==========================================
// DELETE PRODUCT
// ==========================================

async function deleteProduct(index) {
  const product = adminProducts[index];

  if (!confirm(`Delete product "${product.name}"?`)) {
    return;
  }

  try {
    await adminFetch(`/api/products/${product.id}`, {
      method: "DELETE",
    });

    await loadAdminProductsFromBackend();

    alert("Product deleted successfully!");
  } catch (error) {
    console.error("Delete Error:", error);
    alert(error.message);
  }
}

// ==========================================
// LOAD ORDERS FROM DATABASE
// ==========================================

async function loadAdminOrdersFromBackend() {
  try {
    const data = await adminFetch("/api/orders");

    adminOrders = (data.orders || []).map((order) => ({
      id: String(order.id),
      customer: order.customer_name,
      total: order.total,
      status: order.status,
      paymentStatus: order.payment_status,
      date: order.order_date,
    }));

    displayAdminOrders();
    displayAdminProducts();

    console.log("Orders loaded from database:", adminOrders);
  } catch (error) {
    console.error("Admin Orders Error:", error);
    alert(error.message);
  }
}

// ==========================================
// DISPLAY ORDERS
// ==========================================

function displayAdminOrders() {
  const orderList = document.getElementById("admin-order-list");

  orderList.innerHTML = "";

  const searchText = orderSearch.value.toLowerCase();
  const selectedStatus = orderStatusFilter.value;

  const filteredOrders = adminOrders.filter((order) => {
    const matchesSearch =
      order.id.toLowerCase().includes(searchText) ||
      order.customer.toLowerCase().includes(searchText);

    const matchesStatus =
      selectedStatus === "all" || order.status === selectedStatus;

    return matchesSearch && matchesStatus;
  });

  filteredOrders.forEach((order) => {
    const index = adminOrders.indexOf(order);

    const isCancelled = order.status === "Cancelled";

    orderList.innerHTML += `
      <tr>
        <td>${escapeHTML(order.id)}</td>
        <td>${escapeHTML(order.customer)}</td>
        <td>₹${Number(order.total).toFixed(2)}</td>
        <td>${escapeHTML(order.status)}</td>
        <td>${order.date ? escapeHTML(new Date(order.date).toLocaleString()) : "Not available"}</td>

        <td>
          <select
            class="order-status-select ${order.status.toLowerCase()}"
            id="order-status-${index}"
            ${isCancelled ? "disabled" : ""}
            onchange="updateOrderStatus(${index}, this.value)"
          >
            <option value="Pending" ${order.status === "Pending" ? "selected" : ""}>Pending</option>
            <option value="Processing" ${order.status === "Processing" ? "selected" : ""}>Processing</option>
            <option value="Shipped" ${order.status === "Shipped" ? "selected" : ""}>Shipped</option>
            <option value="Delivered" ${order.status === "Delivered" ? "selected" : ""}>Delivered</option>
          </select>
        </td>

        <td>
          <button class="view-details-btn"
            onclick="viewOrderDetails(${index})">
            View Details
          </button>

          ${
            !isCancelled && ["Pending", "Processing"].includes(order.status)
              ? `<button class="delete-order-btn"
                onclick="deleteOrder(${index})">
                Cancel Order
              </button>`
              : ""
          }
        </td>
      </tr>
    `;
  });

  if (!filteredOrders.length) {
    orderList.innerHTML = `
      <tr><td colspan="7">No Orders Found</td></tr>
    `;
  }
}

// ==========================================
// UPDATE ORDER STATUS
// ==========================================

async function updateOrderStatus(index, newStatus) {
  const order = adminOrders[index];
  const oldStatus = order.status;

  order.status = newStatus;
  displayAdminOrders();
  displayAdminProducts();

  try {
    await adminFetch(`/api/orders/${order.id}`, {
      method: "PUT",
      body: JSON.stringify({ status: newStatus }),
    });

    console.log("Order status updated!");
  } catch (error) {
    order.status = oldStatus;
    displayAdminOrders();
    displayAdminProducts();

    alert(error.message);
  }
}

// ==========================================
// VIEW ORDER DETAILS
// ==========================================

async function viewOrderDetails(index) {
  const order = adminOrders[index];

  try {
    const data = await adminFetch(`/api/admin/orders/${order.id}`);

    const details = data.order;
    const items = data.items || [];

    let productDetails = "";

    if (items.length) {
      items.forEach((item) => {
        productDetails +=
          `\n${item.product_name}` +
          ` | Qty: ${item.quantity}` +
          ` | Price: ₹${item.price}` +
          ` | Subtotal: ₹${item.subtotal}`;
      });
    } else {
      productDetails = "\nNo product details available";
    }

    alert(
      `Order ID: ${details.id}` +
        `\nCustomer: ${details.customer_name}` +
        `\nCustomer ID: ${details.customer_id ?? "Legacy order"}` +
        `\nProducts: ${productDetails}` +
        `\nTotal Amount: ₹${details.total}` +
        `\nOrder Status: ${details.status}` +
        `\nPayment Status: ${details.payment_status}` +
        `\nOrder Date: ${details.order_date ? new Date(details.order_date).toLocaleString() : "Not available"}` +
        `\nPayment ID: ${details.payment_id || "Not available"}`,
    );
  } catch (error) {
    console.error("Order Details Error:", error);
    alert(error.message);
  }
}

// ==========================================
// CANCEL ORDER AND RESTORE STOCK
// ==========================================

async function deleteOrder(index) {
  const order = adminOrders[index];

  if (
    !confirm(
      `Cancel Order #${order.id}?\n\nStock will be restored if cancellation is allowed.`,
    )
  ) {
    return;
  }

  try {
    await adminFetch(`/api/admin/orders/${order.id}/cancel`, {
      method: "PUT",
      body: JSON.stringify({}),
    });

    await Promise.all([
      loadAdminOrdersFromBackend(),
      loadAdminProductsFromBackend(),
    ]);

    alert("Order cancelled and stock restored successfully!");
  } catch (error) {
    console.error("Order Cancellation Error:", error);
    alert(error.message);
  }
}

// ==========================================
// INITIALIZE ADMIN PANEL
// ==========================================

displayCategories();
displayAdminProducts();
displayAdminOrders();

loadAdminProductsFromBackend();
loadAdminOrdersFromBackend();
