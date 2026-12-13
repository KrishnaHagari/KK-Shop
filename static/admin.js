console.log("KK Admin come To Rule");

let categories = JSON.parse(localStorage.getItem("kkCategories")) || [
  "Men",
  "Women",
  "Kids",
];

let adminProducts = [];

function addCategory() {
  let newCategoryInput = document.getElementById("new-category");

  let newCategory = newCategoryInput.value.trim();

  if (newCategory === "") {
    alert("Please enter a category!");
    return;
  }

  let categoryExists = categories.some((category) => {
    return category.toLowerCase() === newCategory.toLowerCase();
  });

  if (categoryExists) {
    alert("Category already exists!");
    return;
  }

  categories.push(newCategory);

  localStorage.setItem("kkCategories", JSON.stringify(categories));

  let categorySelect = document.getElementById("product-category");

  let option = document.createElement("option");
  option.value = newCategory;
  option.textContent = newCategory;

  categorySelect.appendChild(option);

  newCategoryInput.value = "";

  alert("Category added successfully!");
}

function displayCategories() {
  let categorySelect = document.getElementById("product-category");

  categorySelect.innerHTML = `
        <option value="">Select Category</option>
    `;

  categories.forEach((category) => {
    let option = document.createElement("option");

    option.value = category;
    option.textContent = category;

    categorySelect.appendChild(option);
  });
}

function toggleCategoryManager() {
  let categoryManager = document.getElementById("category-manager-list");

  if (categoryManager.style.display === "none") {
    categoryManager.style.display = "block";
    displayManageCategories();
  } else {
    categoryManager.style.display = "none";
  }
}

function displayManageCategories() {
  let categoryManager = document.getElementById("category-manager-list");

  categoryManager.innerHTML = "";

  categories.forEach((category) => {
    let categoryRow = document.createElement("div");

    categoryRow.innerHTML = `
            <span>${category}</span>
            <button type="button" onclick="deleteCategory('${category}')">
                Remove
            </button>
        `;

    categoryManager.appendChild(categoryRow);
  });
}

function deleteCategory(categoryName) {
  let categoryUsed = adminProducts.some((product) => {
    return product.category === categoryName;
  });

  if (categoryUsed) {
    alert("This category has products. Please change their category first!");
    return;
  }

  let confirmDelete = confirm(
    `Are you sure you want to delete ${categoryName}?`,
  );

  if (!confirmDelete) {
    return;
  }

  categories = categories.filter((category) => {
    return category !== categoryName;
  });

  localStorage.setItem("kkCategories", JSON.stringify(categories));

  displayCategories();
  displayManageCategories();

  alert("Category deleted successfully!");
}

function saveAdminProducts() {
  localStorage.setItem(
    "kkProducts",
    JSON.stringify(adminProducts.map(({ image, ...product }) => product)),
  );
}

let adminOrders = [];

adminProducts.forEach((product) => {
  if (!product.image) {
    if (product.name === "Shirt") {
      product.image = "shirt.jpg";
    } else if (product.name === "Jeans") {
      product.image = "jeans.jpg";
    } else if (product.name === "T-Shirt") {
      product.image = "tshirt.jpg";
    }
  }
});

saveAdminProducts();

function saveAdminOrders() {
  localStorage.setItem("kkOrders", JSON.stringify(adminOrders));
}

let orderSearch = document.getElementById("order-search");

let orderStatusFilter = document.getElementById("order-status-filter");

orderSearch.addEventListener("input", displayAdminOrders);

orderStatusFilter.addEventListener("change", displayAdminOrders);

let productSearch = document.getElementById("product-search");

let productStatusFilter = document.getElementById("product-search-filter");

let productSort = document.getElementById("product-sort");

productSort.addEventListener("change", displayAdminProducts);

productSearch.addEventListener("input", displayAdminProducts);

productStatusFilter.addEventListener("change", displayAdminProducts);

function displayAdminOrders() {
  let adminOrderList = document.getElementById("admin-order-list");

  adminOrderList.innerHTML = "";
  let searchText = orderSearch.value.toLowerCase();

  let selectedStatus = orderStatusFilter.value;

  let filteredOrders = adminOrders.filter((order) => {
    let matchesSearch =
      order.id.toLowerCase().includes(searchText) ||
      order.customer.toLowerCase().includes(searchText);

    let matchesStatus =
      selectedStatus === "all" || order.status === selectedStatus;

    return matchesSearch && matchesStatus;
  });

  for (let order of filteredOrders) {
    adminOrderList.innerHTML += `
            <tr>
                <td>${order.id}</td>
                <td>${order.customer}</td>
                <td>₹${order.total}</td>
                <td>${order.status}</td>
                <td>${order.date || "Not available"}</td>
                <td>
    <select
    class="order-status-select  ${order.status.toLowerCase()}"
    id="order-status-${adminOrders.indexOf(order)}"
    name="order-status"
    onchange="updateOrderStatus(${adminOrders.indexOf(order)}, this.value)">
        <option value="Pending" ${order.status === "Pending" ? "selected" : ""}>Pending</option>
<option value="Processing" ${order.status === "Processing" ? "selected" : ""}>Processing</option>
<option value="Shipped" ${order.status === "Shipped" ? "selected" : ""}>Shipped</option>
<option value="Delivered" ${order.status === "Delivered" ? "selected" : ""}>Delivered</option>
    </select>
</td>
<td>
    <button class="view-details-btn" onclick="viewOrderDetails(${adminOrders.indexOf(order)})">
    View Details
</button>

<button class="delete-order-btn" onclick="deleteOrder(${adminOrders.indexOf(order)})">
    Delete
</button>
</td>
            </tr>
        `;
  }
  if (filteredOrders.length === 0) {
    adminOrderList.innerHTML = `
        <tr>
            <td colspan="7">No Orders Found</td>
        </tr>
    `;
  }
}

displayAdminOrders();

async function updateOrderStatus(index, newStatus) {
  let order = adminOrders[index];
  let oldStatus = order.status;

  // Immediate UI update
  order.status = newStatus;

  let statusSelect = document.getElementById(`order-status-${index}`);
  console.log("Selected status:", newStatus);
  console.log("Dropdown element:", statusSelect);
  statusSelect.value = newStatus;

  statusSelect.className = `order-status-select ${newStatus.toLowerCase()}`;

  try {
    let response = await fetch(`http://127.0.0.1:5000/api/orders/${order.id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        status: newStatus,
      }),
    });

    let data = await response.json();

    if (!response.ok) {
      throw new Error(data.message);
    }
  } catch (error) {
    console.error("Status update failed:", error);

    // Restore old status if update fails
    order.status = oldStatus;
    statusSelect.value = oldStatus;
    statusSelect.className = `order-status-select ${oldStatus.toLowerCase()}`;
  }
}

function viewOrderDetails(index) {
  let order = adminOrders[index];

  let productDetails = "";

  if (order.products) {
    for (let item of order.products) {
      productDetails +=
        "\n" +
        item.name +
        " - Qty: " +
        item.quantity +
        " - Price: ₹" +
        item.price;
    }
  } else {
    productDetails = "\nProduct details not available";
  }

  alert(
    "Order ID: " +
      order.id +
      "\nCustomer: " +
      order.customer +
      "\nProducts: " +
      productDetails +
      "\nTotal Amount: ₹" +
      order.total +
      "\nStatus: " +
      order.status,
  );
}

async function loadAdminProductsFromBackend() {
  console.time("Admin Products Loading");
  try {
    let response = await fetch("http://127.0.0.1:5000/api/products");

    let data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Products loading failed!");
    }

    adminProducts = data.products;

    displayAdminProducts();

    console.timeEnd("Admin Products Loading");

    console.log("Admin Products Loaded from Database!", adminProducts);
  } catch (error) {
    console.error("Product Loading Error:", error);
  }
}

function displayAdminProducts() {
  let totalProducts = adminProducts.length;

  let availableStock = adminProducts.reduce(
    (total, product) => total + product.stock,
    0,
  );

  let lowStockCount = adminProducts.filter(
    (product) => product.stock > 0 && product.stock <= 5,
  ).length;

  let outStockCount = adminProducts.filter(
    (product) => product.stock === 0,
  ).length;

  document.getElementById("out-stock-count").innerText = outStockCount;
  document.getElementById("low-stock-count").innerText = lowStockCount;
  document.getElementById("total-products").innerText = totalProducts;
  document.getElementById("available-stock").innerText = availableStock;

  // Total Orders Count
  document.getElementById("total-orders").innerText = adminOrders.length;

  // Order Status Counts
  document.getElementById("pending-orders").innerText = adminOrders.filter(
    (order) => order.status === "Pending",
  ).length;

  document.getElementById("processing-orders").innerText = adminOrders.filter(
    (order) => order.status === "Processing",
  ).length;

  document.getElementById("shipped-orders").innerText = adminOrders.filter(
    (order) => order.status === "Shipped",
  ).length;

  document.getElementById("delivered-orders").innerText = adminOrders.filter(
    (order) => order.status === "Delivered",
  ).length;

  let adminProductList = document.getElementById("admin-product-list");
  adminProductList.innerHTML = "";

  let searchText = productSearch.value.toLowerCase();
  let selectedStatus = productStatusFilter.value;

  let filteredProducts = adminProducts.filter((product) => {
    let matchesSearch =
      product.name.toLowerCase().includes(searchText) ||
      product.category.toLowerCase().includes(searchText);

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

  let sortOrder = productSort.value;

  if (sortOrder === "price-low") {
    filteredProducts.sort((a, b) => a.price - b.price);
  } else if (sortOrder === "price-high") {
    filteredProducts.sort((a, b) => b.price - a.price);
  } else if (sortOrder === "stock-low") {
    filteredProducts.sort((a, b) => a.stock - b.stock);
  } else if (sortOrder === "stock-high") {
    filteredProducts.sort((a, b) => b.stock - a.stock);
  }

  for (let product of filteredProducts) {
    let status;
    let statusClass;

    if (product.stock === 0) {
      status = "Out of Stock";
      statusClass = "out-stock";
    } else if (product.stock <= 5) {
      status = "Low Stock";
      statusClass = "low-stock";
    } else {
      status = "In Stock";
      statusClass = "in-stock";
    }

    adminProductList.innerHTML += `
      <tr>
        <td>${product.name}</td>
        <td>
          ${
            product.image
              ? `<img src="${
                  product.image.startsWith("data:")
                    ? product.image
                    : "images/" + product.image
                }" width="60" height="60" style="object-fit: cover;">`
              : "No Image"
          }
        </td>
        <td>${product.price || 0}</td>
        <td>${product.stock}</td>
        <td class="${statusClass}">${status}</td>
        <td>${product.category || "Uncategorized"}</td>
        <td>
          <button onclick="editProduct(${adminProducts.indexOf(product)})">
            Edit
          </button>

          <button onclick="deleteProduct(${adminProducts.indexOf(product)})">
            Delete
          </button>

          <button onclick="updateStock(${adminProducts.indexOf(product)}, 1)">
            Stock +
          </button>

          <button onclick="updateStock(${adminProducts.indexOf(product)}, -1)">
            Stock -
          </button>

          <button onclick="setStock(${adminProducts.indexOf(product)})">
            Update Stock
          </button>
        </td>
      </tr>
    `;
  }

  if (filteredProducts.length === 0) {
    adminProductList.innerHTML = `
      <tr>
        <td colspan="6">No Products Found</td>
      </tr>
    `;
  }
}

displayAdminProducts();

function updateStock(index, change) {
  if (adminProducts[index].stock + change < 0) {
    alert("Stock cannot be negative!");
    return;
  }

  adminProducts[index].stock += change;

  saveAdminProducts();

  displayAdminProducts();
}

function setStock(index) {
  let newStock = prompt("Enter New Stock Quantity:");

  if (newStock === null || newStock.trim() === "") {
    return;
  }

  newStock = Number(newStock);

  if (!Number.isInteger(newStock) || newStock < 0) {
    alert("Please enter a valid stock quantity!");
    return;
  }

  adminProducts[index].stock = newStock;

  saveAdminProducts();

  displayAdminProducts();
}

let productForm = document.getElementById("product-form");

productForm.addEventListener("submit", function (event) {
  event.preventDefault();

  let imageInput = document.getElementById("product-image");
  let selectedImage = imageInput.files[0];

  if (!selectedImage) {
    alert("Please select a product image!");
    return;
  }

  if (!selectedImage.type.startsWith("image/")) {
    alert("Please select a valid image file!");
    return;
  }
  let productName = document.getElementById("product-name").value.trim();
  let description = document.getElementById("product-description").value.trim();
  let productPrice = Number(document.getElementById("product-price").value);
  let productStock = Number(document.getElementById("product-stock").value);
  let productCategory = document
    .getElementById("product-category")
    .value.trim();

  console.log("Selected Category:", productCategory);
  let duplicateProduct = adminProducts.some((product) => {
    return product.name.toLowerCase() === productName.toLowerCase();
  });

  if (duplicateProduct) {
    alert("Product already exists!");
    return;
  }

  let reader = new FileReader();

  reader.onload = async function () {
    let newProduct = {
      name: productName,
      price: productPrice,
      stock: productStock,
      category: productCategory,
      description: description,
      image: reader.result,
    };

    try {
      let response = await fetch("http://127.0.0.1:5000/api/products", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(newProduct),
      });

      let data = await response.json();

      console.log("Backend Product Response:", data);

      if (!response.ok) {
        throw new Error(data.message || "Product save failed!");
      }
      newProduct.id = data.id;

      adminProducts.push(newProduct);

      saveAdminProducts();
      displayAdminProducts();
      productForm.reset();

      alert("Product added successfully!");
    } catch (error) {
      console.error("Product Error:", error);
      alert(error.message);
    }
  };

  reader.readAsDataURL(selectedImage);
});

function deleteOrder(index) {
  let confirmDelete = confirm("Are you sure you want to delete this order?");

  if (confirmDelete) {
    adminOrders.splice(index, 1);

    saveAdminOrders();

    displayAdminOrders();
    displayAdminProducts();
  }
}

async function deleteProduct(index) {
  let selectedProduct = adminProducts[index];

  console.log(selectedProduct);

  console.log("Selected Product ID:", selectedProduct.id);

  try {
    let response = await fetch(
      `http://127.0.0.1:5000/api/products/${selectedProduct.id}`,
      {
        method: "DELETE",
      },
    );

    let data = await response.json();

    if (!response.ok) {
      throw new Error(data.message);
    }

    adminProducts.splice(index, 1);

    displayAdminProducts();

    alert("Product deleted successfully!");
  } catch (error) {
    console.error("Delete Error:", error);
    alert(error.message);
  }
}

function editProduct(index) {
  let product = adminProducts[index];

  let newName = prompt("Enter Product Name", product.name);

  if (newName === null) return;

  let newPrice = prompt("Enter Product Price", product.price);

  if (newPrice === null) return;

  let newStock = prompt("Enter Product Stock", product.stock);

  let newCategory = prompt("Enter Product Category", product.category);

  if (newCategory === null) return;

  if (newCategory.trim() === "") {
    alert("Please enter valid category!");
    return;
  }

  if (newStock === null) return;

  if (newName.trim() === "") {
    alert("Product name cannot be empty!");
    return;
  }

  if (
    newPrice.trim() === "" ||
    isNaN(Number(newPrice)) ||
    Number(newPrice) <= 0
  ) {
    alert("Please enter valid price!");
    return;
  }

  if (
    newStock.trim() === "" ||
    isNaN(Number(newStock)) ||
    Number(newStock) < 0 ||
    !Number.isInteger(Number(newStock))
  ) {
    alert("Please enter valid whole number stock!");
    return;
  }

  product.name = newName;
  product.price = Number(newPrice);
  product.stock = Number(newStock);
  product.category = newCategory;

  saveAdminProducts();

  displayAdminProducts();
}
displayCategories();

async function loadAdminOrdersFromBackend() {
  console.time("Admin Orders Loading");
  try {
    let response = await fetch("http://127.0.0.1:5000/api/orders");

    let data = await response.json();

    if (!response.ok) {
      throw new Error("Failed to load orders!");
    }

    adminOrders = data.orders.map((order) => ({
      id: String(order.id),
      customer: order.customer_name,
      total: order.total,
      status: order.status,
      date: order.order_date,
    }));

    displayAdminOrders();
    console.timeEnd("Admin Orders Loading");

    console.log("Admin Orders Loaded from Database!");
  } catch (error) {
    console.error("Admin Orders Error:", error);
  }
}

loadAdminOrdersFromBackend();

loadAdminProductsFromBackend();
