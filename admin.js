// =========================================
// MENÚ DIGITAL - PANEL DE ADMINISTRACIÓN
// =========================================

const SUPABASE_URL = "https://bmmjkwuolwhrbmnsncws.supabase.co";
const SUPABASE_KEY = "sb_publishable_MH-iXcjRXDMPrdxz4N0mBw_OteOKx7w";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

const loginForm = document.getElementById("login-form");
const loginButton = document.getElementById("login-button");
const loginError = document.getElementById("login-error");

let currentUser = null;
let userRestaurants = [];
let currentRestaurantIndex = 0;

// =========================================
// UTILIDADES
// =========================================

function showError(message) {
    loginError.textContent = message;
    loginError.hidden = false;
}

function hideError() {
    loginError.textContent = "";
    loginError.hidden = true;
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function safeImageURL(url) {
    if (!url) return "https://placehold.co/600x450/f0ede5/243b2e?text=Sin+imagen";

    try {
        const parsed = new URL(url);
        if (parsed.protocol === "https:" || parsed.protocol === "http:") {
            return parsed.href;
        }
    } catch (error) {
        console.warn("URL de imagen inválida:", url);
    }

    return "https://placehold.co/600x450/f0ede5/243b2e?text=Sin+imagen";
}

function formatPrice(price) {
    return new Intl.NumberFormat("es-UY", {
        style: "currency",
        currency: "UYU",
        maximumFractionDigits: 0
    }).format(Number(price) || 0);
}

// =========================================
// OBTENER RESTAURANTES DEL USUARIO
// =========================================

async function getUserRestaurants(userId) {

    const { data, error } = await supabaseClient
        .from("restaurant_members")
        .select(`
            restaurant_id,
            role,
            restaurants (
                name,
                slug,
                primary_color,
                secondary_color
            )
        `)
        .eq("user_id", userId);

    if (error) throw error;

    if (!data || data.length === 0) {
        throw new Error("Tu usuario no tiene restaurantes asignados.");
    }

    return data;
}

// =========================================
// MOSTRAR DASHBOARD
// =========================================

function renderDashboard() {

    const restaurantOptions = userRestaurants.map((item, index) => `
        <option value="${index}">
            ${escapeHTML(item.restaurants.name)}
        </option>
    `).join("");

    loginForm.innerHTML = `
        <div class="dashboard">

            <div class="dashboard-header">
                <div>
                    <h2>Panel de administración</h2>
                    <p>Seleccioná el restaurante que querés administrar.</p>
                </div>

                <button type="button" id="logout-button">
                    Cerrar sesión
                </button>
            </div>

            <div class="restaurant-selector">
                <label for="restaurant-select">Mis restaurantes</label>
                <select id="restaurant-select">
                    ${restaurantOptions}
                </select>
            </div>

            <div id="restaurant-dashboard"></div>

        </div>
    `;

    document.getElementById("restaurant-select")
        .addEventListener("change", function() {
            currentRestaurantIndex = Number(this.value);
            loadRestaurantDashboard(currentRestaurantIndex);
        });

    document.getElementById("logout-button")
        .addEventListener("click", logout);

    loadRestaurantDashboard(0);
}

// =========================================
// CARGAR DATOS DEL RESTAURANTE
// =========================================

async function loadRestaurantDashboard(index) {

    const container = document.getElementById("restaurant-dashboard");
    const membership = userRestaurants[index];

    if (!membership) return;

    const restaurant = membership.restaurants;

    container.innerHTML = "<p>Cargando información...</p>";

    document.documentElement.style.setProperty(
        "--admin-primary",
        restaurant.primary_color || "#243b2e"
    );

    document.documentElement.style.setProperty(
        "--admin-accent",
        restaurant.secondary_color || "#c87950"
    );

    try {

        const { count: productsCount, error: productsCountError } =
            await supabaseClient
                .from("products")
                .select("*", { count: "exact", head: true })
                .eq("restaurant_id", membership.restaurant_id);

        if (productsCountError) throw productsCountError;

        const { count: categoriesCount, error: categoriesCountError } =
            await supabaseClient
                .from("categories")
                .select("*", { count: "exact", head: true })
                .eq("restaurant_id", membership.restaurant_id);

        if (categoriesCountError) throw categoriesCountError;

        container.innerHTML = `
            <div class="restaurant-welcome">
                <h3>${escapeHTML(restaurant.name)}</h3>
                <p>Tu rol: ${escapeHTML(membership.role)}</p>
                <p>Dirección pública del menú:</p>
                <a href="/?r=${encodeURIComponent(restaurant.slug)}" target="_blank" rel="noopener">
                    Ver menú
                </a>
            </div>

            <div class="dashboard-stats">
                <div class="stat-card">
                    <span>Productos</span>
                    <strong>${productsCount ?? 0}</strong>
                </div>

                <div class="stat-card">
                    <span>Categorías</span>
                    <strong>${categoriesCount ?? 0}</strong>
                </div>
            </div>

            <section class="products-section">
                <div class="section-heading">
                    <div>
                        <h3>Productos</h3>
                        <p>Administrá los productos de tu restaurante.</p>
                    </div>
                </div>

                <div id="products-list" class="products-grid">
                    <p>Cargando productos...</p>
                </div>
            </section>
        `;

        await loadProducts(membership.restaurant_id);

    } catch (error) {

        console.error("Error al cargar el restaurante:", error);

        container.innerHTML = `
            <p class="login-error">
                No pudimos cargar los datos del restaurante.
            </p>
        `;
    }
}

// =========================================
// CARGAR PRODUCTOS
// =========================================

async function loadProducts(restaurantId) {

    const productsContainer = document.getElementById("products-list");

    const { data: categories, error: categoriesError } =
        await supabaseClient
            .from("categories")
            .select("id, name")
            .eq("restaurant_id", restaurantId);

    if (categoriesError) throw categoriesError;

    const categoryNames = new Map(
        (categories || []).map(category => [
            category.id,
            category.name
        ])
    );

    const { data: products, error: productsError } =
        await supabaseClient
            .from("products")
            .select(`
                id,
                category_id,
                name,
                description,
                price,
                image_path,
                is_available,
                is_published,
                sort_order
            `)
            .eq("restaurant_id", restaurantId)
            .order("sort_order", { ascending: true });

    if (productsError) throw productsError;

    if (!products || products.length === 0) {
        productsContainer.innerHTML = `
            <div class="empty-products">
                <h4>Todavía no hay productos</h4>
                <p>Cuando agregues productos, aparecerán aquí.</p>
            </div>
        `;
        return;
    }

    productsContainer.innerHTML = products.map(product => {

        const imageURL = safeImageURL(product.image_path);

        const categoryName =
            categoryNames.get(product.category_id) || "Sin categoría";

        return `
            <article class="product-card">

                <div class="product-image">
                    <img
                        src="${escapeHTML(imageURL)}"
                        alt="${escapeHTML(product.name)}"
                        loading="lazy"
                        onerror="this.onerror=null;this.src='https://placehold.co/600x450/f0ede5/243b2e?text=Sin+imagen';"
                    >
                </div>

                <div class="product-card-content">

                    <div class="product-category">
                        ${escapeHTML(categoryName)}
                    </div>

                    <h4>${escapeHTML(product.name)}</h4>

                    <p class="product-description">
                        ${escapeHTML(product.description || "Sin descripción")}
                    </p>

                    <div class="product-price">
                        ${formatPrice(product.price)}
                    </div>

                    <div class="product-status">
                        <span class="${product.is_available ? "status-available" : "status-unavailable"}">
                            ${product.is_available ? "Disponible" : "Agotado"}
                        </span>

                        <span class="${product.is_published ? "status-published" : "status-unpublished"}">
                            ${product.is_published ? "Publicado" : "No publicado"}
                        </span>
                    </div>

                    <div class="product-actions">
                        <button
                            type="button"
                            class="delete-product-button"
                            data-product-id="${escapeHTML(product.id)}"
                            data-product-name="${escapeHTML(product.name)}"
                        >
                            Eliminar
                        </button>
                    </div>

                </div>

            </article>
        `;

    }).join("");

    // Asociar acciones de eliminación.

    productsContainer
        .querySelectorAll(".delete-product-button")
        .forEach(button => {

            button.addEventListener("click", function() {

                deleteProduct(
                    this.dataset.productId,
                    this.dataset.productName
                );

            });

        });
}

// =========================================
// ELIMINAR PRODUCTO
// =========================================

async function deleteProduct(productId, productName) {

    const confirmed = confirm(
        `¿Estás seguro de que querés eliminar "${productName}"?\n\nEsta acción no se puede deshacer.`
    );

    if (!confirmed) return;

    const membership = userRestaurants[currentRestaurantIndex];

    const { error } = await supabaseClient
        .from("products")
        .delete()
        .eq("id", productId)
        .eq("restaurant_id", membership.restaurant_id);

    if (error) {

        console.error("Error al eliminar producto:", error);

        alert("No se pudo eliminar el producto. Verificá tus permisos.");

        return;
    }

    alert("Producto eliminado correctamente.");

    await loadRestaurantDashboard(currentRestaurantIndex);
}

// =========================================
// INICIAR SESIÓN
// =========================================

loginForm.addEventListener("submit", async function(event) {

    event.preventDefault();
    hideError();

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    loginButton.disabled = true;
    loginButton.textContent = "Ingresando...";

    try {

        const { data, error } =
            await supabaseClient.auth.signInWithPassword({
                email,
                password
            });

        if (error) throw error;

        currentUser = data.user;

        userRestaurants = await getUserRestaurants(currentUser.id);

        renderDashboard();

    } catch (error) {

        console.error("Error de autenticación:", error);

        await supabaseClient.auth.signOut();

        showError(
            error.message === "Invalid login credentials"
                ? "Correo electrónico o contraseña incorrectos."
                : error.message || "No se pudo iniciar sesión."
        );

    } finally {

        loginButton.disabled = false;
        loginButton.textContent = "Iniciar sesión";
    }
});

// =========================================
// CERRAR SESIÓN
// =========================================

async function logout() {

    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        console.error("Error al cerrar sesión:", error);
        return;
    }

    window.location.reload();
}
