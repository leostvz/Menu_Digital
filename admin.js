// =========================================
// MENÚ DIGITAL - PANEL DE ADMINISTRACIÓN
// =========================================

const SUPABASE_URL = "https://bmmjkwuolwhrbmnsncws.supabase.co";
const SUPABASE_KEY = "sb_publishable_MH-iXcjRXDMPrdxz4N0mBw_OteOKx7w";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

// Elementos principales

const loginForm = document.getElementById("login-form");
const loginButton = document.getElementById("login-button");
const loginError = document.getElementById("login-error");

let currentUser = null;
let userRestaurants = [];

// =========================================
// MENSAJES
// =========================================

function showError(message) {
    loginError.textContent = message;
    loginError.hidden = false;
}

function hideError() {
    loginError.textContent = "";
    loginError.hidden = true;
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
            ${item.restaurants.name}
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
                <label for="restaurant-select">
                    Mis restaurantes
                </label>

                <select id="restaurant-select">
                    ${restaurantOptions}
                </select>
            </div>

            <div id="restaurant-dashboard"></div>

        </div>
    `;

    document.getElementById("restaurant-select")
        .addEventListener("change", function() {
            loadRestaurantDashboard(Number(this.value));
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

    try {

        const { count: productsCount, error: productsError } =
            await supabaseClient
                .from("products")
                .select("*", { count: "exact", head: true })
                .eq("restaurant_id", membership.restaurant_id);

        if (productsError) throw productsError;

        const { count: categoriesCount, error: categoriesError } =
            await supabaseClient
                .from("categories")
                .select("*", { count: "exact", head: true })
                .eq("restaurant_id", membership.restaurant_id);

        if (categoriesError) throw categoriesError;

        container.innerHTML = `
            <div class="restaurant-welcome">
                <h3>${restaurant.name}</h3>
                <p>Tu rol: ${membership.role}</p>
                <p>Dirección pública del menú:</p>
                <a href="/?r=${encodeURIComponent(restaurant.slug)}" target="_blank">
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
        `;

        // Aplicar colores del restaurante seleccionado.

        document.documentElement.style.setProperty(
            "--admin-primary",
            restaurant.primary_color || "#243b2e"
        );

        document.documentElement.style.setProperty(
            "--admin-accent",
            restaurant.secondary_color || "#c87950"
        );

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
