// =========================================
// MENÚ DIGITAL - AUTENTICACIÓN DEL PANEL
// =========================================

// CONFIGURACIÓN DE SUPABASE
// Utilizar los mismos datos que en app.js.

const SUPABASE_URL = "https://bmmjkwuolwhrbmnsncws.supabase.co";
const SUPABASE_KEY = "sb_publishable_MH-iXcjRXDMPrdxz4N0mBw_OteOKx7w";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

// ELEMENTOS DEL DOM

const loginForm = document.getElementById("login-form");
const loginButton = document.getElementById("login-button");
const loginError = document.getElementById("login-error");

// =========================================
// MOSTRAR ERRORES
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
// VERIFICAR MEMBRESÍAS
// =========================================

async function checkUserAccess(user) {

    const { data, error } = await supabaseClient
        .from("restaurant_members")
        .select(`
            restaurant_id,
            role,
            restaurants (
                name,
                slug
            )
        `)
        .eq("user_id", user.id);

    if (error) {
        throw error;
    }

    if (!data || data.length === 0) {
        throw new Error(
            "Tu usuario no tiene acceso a ningún restaurante."
        );
    }

    return data;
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

        const { data, error } = await supabaseClient.auth.signInWithPassword({
            email,
            password
        });

        if (error) {
            throw error;
        }

        const user = data.user;

        if (!user) {
            throw new Error("No se pudo identificar al usuario.");
        }

        // Verificar que el usuario tenga al menos una membresía.

        const memberships = await checkUserAccess(user);

        // Mostrar confirmación temporal.
        // El panel principal se incorporará en la siguiente etapa.

        loginForm.innerHTML = `
            <div class="login-success">
                <h2>¡Bienvenido!</h2>
                <p>Sesión iniciada correctamente.</p>

                <h3>Tus restaurantes</h3>

                <ul>
                    ${memberships.map(item => `
                        <li>
                            <strong>${item.restaurants.name}</strong>
                            <span>Rol: ${item.role}</span>
                        </li>
                    `).join("")}
                </ul>

                <button type="button" id="logout-button">
                    Cerrar sesión
                </button>
            </div>
        `;

        document.getElementById("logout-button")
            .addEventListener("click", logout);

    } catch (error) {

        console.error("Error de autenticación:", error);

        // Si el inicio de sesión fue válido pero falló
        // la comprobación de acceso, cerrar la sesión.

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
