const SESSION_API_BASE_URL =
  window.location.hostname === "127.0.0.1" ||
  window.location.hostname === "localhost"
    ? "http://127.0.0.1:5000"
    : "";
const API_BASE_URL = "https://kk-shop-92ql.onrender.com";
console.log("KK SHOP LOADED");

// 1. Product Details

let products = JSON.parse(localStorage.getItem("kkProducts")) || [
  {
    name: "Shirt",
    price: 500,
    stock: 10,
    category: "Men",
    description: "Premium cotton casual shirt",
    image: "shirt.jpg",
  },
  {
    name: "Jeans",
    price: 1200,
    stock: 5,
    category: "Men",
    description: "Premium Black jeans",
    image: "jeans.jpg",
  },
  {
    name: "T-Shirt",
    price: 400,
    stock: 8,
    category: "Men",
    description: "Premium cotton casual T-shirt",
    image: "tshirt.jpg",
  },
];

// 2. Empty Cart

let cart = [];

let wishlistProductIds = new Set();
let wishlistItems = [];

// 3. Display Products

let productList = document.getElementById("product-list");

function displayProducts(productArray) {
  productList.innerHTML = "";

  for (let i = 0; i < productArray.length; i++) {
    let status;

    if (productArray[i].stock > 0) {
      status = "In Stock";
    } else {
      status = "Out of Stock";
    }

    productList.innerHTML += `
            <div class="product-card">
               <img src="${
                 productArray[i].image &&
                 productArray[i].image.startsWith("data:")
                   ? productArray[i].image
                   : productArray[i].image
                     ? "images/" + productArray[i].image
                     : "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='300'%3E%3Crect width='100%25' height='100%25' fill='%23eeeeee'/%3E%3Ctext x='50%25' y='50%25' font-size='18' text-anchor='middle' fill='%23666666'%3ENo Image%3C/text%3E%3C/svg%3E"
               }"
    alt="${productArray[i].name}">

                <h3>${productArray[i].name}</h3>

                <p>Price: ₹${productArray[i].price}</p>

                <p>Stock: ${productArray[i].stock}</p>

                <p>${status}</p>

                <button onclick="viewDetails(${products.indexOf(productArray[i])})">
                    View Details
                </button>

                <button onclick="addToCart(${products.indexOf(productArray[i])})">
                    Add to Cart
                </button>

                <button onclick="toggleWishlist(${productArray[i].id})">
    ${
      wishlistProductIds.has(productArray[i].id)
        ? "❤️ Remove from Wishlist"
        : "♡ Add to Wishlist"
    }
</button>

            </div>
        `;
  }
}

displayProducts(products);

// ==========================================
// CUSTOMER WISHLIST
// ==========================================

async function loadWishlist() {
  try {
    const response = await fetch(`${SESSION_API_BASE_URL}/api/wishlist`, {
      method: "GET",
      credentials: "include",
    });

    if (response.status === 401) {
      wishlistProductIds.clear();
      wishlistItems = [];
      renderWishlist();
      return;
    }

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message);
    }

    wishlistItems = data.wishlist || [];

    wishlistProductIds = new Set(wishlistItems.map((item) => Number(item.id)));

    filterProducts();
    renderWishlist();
  } catch (error) {
    console.error("Wishlist Loading Error:", error);
  }
}

async function toggleWishlist(productId) {
  productId = Number(productId);

  const isSaved = wishlistProductIds.has(productId);

  try {
    const response = await fetch(
      isSaved
        ? `${SESSION_API_BASE_URL}/api/wishlist/${productId}`
        : `${SESSION_API_BASE_URL}/api/wishlist`,
      {
        method: isSaved ? "DELETE" : "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: isSaved ? undefined : JSON.stringify({ product_id: productId }),
      },
    );

    const data = await response.json();

    if (response.status === 401) {
      alert("Please login first to use Wishlist!");
      window.location.href = "login.html";
      return;
    }

    if (!response.ok) {
      throw new Error(data.message);
    }

    await loadWishlist();

    alert(data.message);
  } catch (error) {
    console.error("Wishlist Error:", error);
    alert("Unable to update Wishlist!");
  }
}

function renderWishlist() {
  const wishlistList = document.getElementById("wishlist-list");

  if (!wishlistList) return;

  wishlistList.innerHTML = "";

  if (wishlistItems.length === 0) {
    wishlistList.innerHTML = "<p>Your wishlist is empty!</p>";
    return;
  }

  wishlistItems.forEach((item) => {
    const product = products.find((p) => Number(p.id) === Number(item.id));

    const image = product?.image
      ? product.image.startsWith("data:")
        ? product.image
        : "images/" + product.image
      : "";

    wishlistList.innerHTML += `
      <div class="wishlist-card">

        ${image ? `<img src="${image}" alt="${item.name}">` : ""}

        <h3>${item.name}</h3>

        <p>Price: ₹${item.price}</p>

        <p>Stock: ${item.stock}</p>

        <button onclick="viewWishlistProduct(${item.id})">
          View Product
        </button>

        <button onclick="toggleWishlist(${item.id})">
          Remove ❤️
        </button>

      </div>
    `;
  });
}

function viewWishlistProduct(productId) {
  const index = products.findIndex(
    (product) => Number(product.id) === Number(productId),
  );

  if (index === -1) {
    alert("Product not available!");
    return;
  }

  viewDetails(index);

  document.getElementById("products").scrollIntoView({
    behavior: "smooth",
  });
}

// 4. View Product Details

function viewDetails(index) {
  let selectedProduct = products[index];
  let imagePath = selectedProduct.image.startsWith("data:")
    ? selectedProduct.image
    : "images/" + selectedProduct.image;

  let productDetails = document.getElementById("product-details");

  productDetails.innerHTML = `

    <div class="details-image">
        <img src="${imagePath}" alt="${selectedProduct.name}">

    </div>

    <div class="details-info">

        <h2>${selectedProduct.name}</h2>

        <p class="product-price">
            Price: ₹${selectedProduct.price}
        </p>

        <p class="product-category">
            Category: ${selectedProduct.category}
        </p>

        <p class="stock-status">
            Stock: ${selectedProduct.stock}
        </p>

        <p>${selectedProduct.description || "No description available"}</p>

        <button onclick="closeDetails()">Close Details</button>

    </div>

`;
}

function closeDetails() {
  document.getElementById("product-details").innerHTML = "";
}

// 5. Add to Cart

function addToCart(index) {
  let selectedProduct = products[index];

  if (selectedProduct.stock <= 0) {
    alert("Out of Stock!");
    return;
  }

  let existingProduct = cart.find((item) => item.name === selectedProduct.name);

  if (existingProduct) {
    if (existingProduct.quantity >= selectedProduct.stock) {
      alert("Maximum stock reached!");
      return;
    }

    existingProduct.quantity++;
  } else {
    cart.push({
      ...selectedProduct,
      quantity: 1,
    });
  }

  updateCart();
}

// 6. Increase Quantity

function increaseQuantity(productName) {
  let item = cart.find((product) => product.name === productName);

  let originalProduct = products.find(
    (product) => product.name === productName,
  );

  if (item.quantity >= originalProduct.stock) {
    alert("Maximum stock reached!");
    return;
  }

  item.quantity++;

  updateCart();
}

// 7. Decrease Quantity

function decreaseQuantity(productName) {
  let item = cart.find((product) => product.name === productName);

  if (item.quantity > 1) {
    item.quantity--;
  } else {
    cart = cart.filter((product) => product.name !== productName);
  }

  updateCart();
}

// 8. Remove From Cart

function removeFromCart(productName) {
  cart = cart.filter((item) => item.name !== productName);

  updateCart();
}

// 9. Update Cart

function updateCart() {
  let cartItems = document.getElementById("cart-items");

  cartItems.innerHTML = "";

  for (let item of cart) {
    cartItems.innerHTML += `
      <div class="cart-item">
        <div class="cart-item-info">
          <h3>${item.name}</h3>
          <p>Price: ₹${item.price}</p>
          <p>Category: ${item.category}</p>
          <p>Quantity: ${item.quantity}</p>
          <p>Subtotal: ₹${item.price * item.quantity}</p>
        </div>

        <div class="cart-item-actions">
          <button onclick="increaseQuantity('${item.name}')">+</button>
          <button onclick="decreaseQuantity('${item.name}')">-</button>
          <button onclick="removeFromCart('${item.name}')">Remove</button>
        </div>
      </div>
    `;
  }

  let totalQuantity = cart.reduce((sum, item) => sum + item.quantity, 0);

  document.getElementById("cart-count").innerText = "My Cart: " + totalQuantity;

  let totalAmount = cart.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );

  document.getElementById("cart-total").innerText = "Total: ₹" + totalAmount;
}

// 10. Checkout

let checkoutButton = document.getElementById("checkout-btn");

checkoutButton.addEventListener("click", checkout);

async function checkout() {
  if (cart.length === 0) {
    alert("Your cart is empty!");
    return;
  }

  let customerName = document.getElementById("customer-name").value.trim();

  if (customerName === "") {
    alert("Please enter your name!");
    return;
  }

  try {
    // Step 1: Create Razorpay order
    let orderResponse = await fetch(
      `${API_BASE_URL}/api/payment/create-order`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          items: cart.map((item) => ({
            id: item.id,
            quantity: item.quantity,
          })),
        }),
      },
    );

    let orderData = await orderResponse.json();

    if (!orderResponse.ok) {
      throw new Error(orderData.message);
    }

    // Step 2: Open Razorpay Checkout
    let options = {
      key: orderData.key_id,
      amount: orderData.order.amount,
      currency: "INR",
      name: "KK Clothes",
      description: "Clothing Purchase",
      order_id: orderData.order.id,

      handler: async function (paymentResponse) {
        try {
          // Step 3: Verify payment
          let verifyResponse = await fetch(
            `${API_BASE_URL}/api/payment/verify`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                ...paymentResponse,
                total: orderData.total,
              }),
            },
          );

          let verifyData = await verifyResponse.json();

          if (!verifyResponse.ok) {
            throw new Error(verifyData.message);
          }

          // Step 4: Save order after payment verification
          let saveResponse = await fetch("/api/orders", {
            method: "POST",
            credentials: "include",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              customer_name: customerName,
              total: orderData.total,
              items: cart.map((item) => ({
                id: item.id,
                quantity: item.quantity,
              })),
              ...paymentResponse,
            }),
          });

          let saveData = await saveResponse.json();

          if (!saveResponse.ok) {
            throw new Error(saveData.message);
          }

          // Step 5: Update stock
          for (let item of cart) {
            let product = products.find(
              (product) => product.name === item.name,
            );

            if (product) {
              product.stock -= item.quantity;
            }
          }

          alert("Payment successful! Order placed.");

          cart = [];
          updateCart();
          filterProducts();
        } catch (error) {
          console.error("Payment Error:", error);
          alert(
            "Payment verification or order saving failed. Please contact support.",
          );
        }
      },

      prefill: {
        name: customerName,
      },

      theme: {
        color: "#D4AF37",
      },
    };

    let razorpay = new Razorpay(options);
    razorpay.open();
  } catch (error) {
    console.error("Checkout Error:", error);
    alert("Unable to start payment. Please try again.");
  }
}

// 11. Search Products

let searchInput = document.getElementById("search-input");

searchInput.addEventListener("input", filterProducts);

// 12. Category Filter

let categoryFilter = document.getElementById("category-filter");

categoryFilter.addEventListener("change", filterProducts);
// Product Sorting

let sortFilter = document.getElementById("sort-filter");

sortFilter.addEventListener("change", function () {
  console.log("Selected Sort:", sortFilter.value);
  filterProducts();
});
// 13. Filter Products

function filterProducts() {
  let searchText = searchInput.value.toLowerCase();

  let selectedCategory = categoryFilter.value;

  let filteredProducts = products.filter((product) => {
    let matchesSearch = product.name.toLowerCase().includes(searchText);

    let matchesCategory =
      selectedCategory === "all" || product.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  let sortOrder = sortFilter.value;

  if (sortOrder === "low-high") {
    filteredProducts.sort((a, b) => a.price - b.price);
  }

  if (sortOrder === "high-low") {
    filteredProducts.sort((a, b) => b.price - a.price);
  }

  displayProducts(filteredProducts);
}

console.log("KK SHOP ALL FEATURES LOADED");

let storeCategories = JSON.parse(localStorage.getItem("kkCategories")) || [
  "Men",
  "Women",
  "Kids",
];

function displayStoreCategories() {
  let categoryFilter = document.getElementById("category-filter");

  categoryFilter.innerHTML = `
        <option value="all">All Categories</option>
    `;

  storeCategories.forEach((category) => {
    let option = document.createElement("option");

    option.value = category;
    option.textContent = category;

    categoryFilter.appendChild(option);
  });
}

displayStoreCategories();

async function loadProductsFromBackend() {
  try {
    console.time("Frontend Products Loading");

    let response = await fetch(`${API_BASE_URL}/api/products`);
    let data = await response.json();

    products = data.products;

    filterProducts();
    console.time("Image Loading");
    await loadProductImages();
    console.timeEnd("Image Loading");
    await loadWishlist();

    console.timeEnd("Frontend Products Loading");

    console.log("Products loaded from Python Backend!");
    console.log("Loaded Products:", products);
  } catch (error) {
    console.log("Backend Connection Error:", error);
  }
}

loadProductsFromBackend();

async function loadProductImages() {
  try {
    let response = await fetch(`${API_BASE_URL}/api/products/images`);

    let data = await response.json();

    let imageMap = {};

    data.images.forEach((item) => {
      imageMap[item.id] = item.image;
    });

    products.forEach((product) => {
      product.image = imageMap[product.id] || null;
    });

    filterProducts();

    console.log("Product Images Loaded!");
  } catch (error) {
    console.log("Image Loading Error:", error);
  }
}
