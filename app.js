
/* =====================================
   CONFIGURACIÓN GENERAL
===================================== */

// CONEXIÓN CON SUPABASE

const SUPABASE_URL = "https://bmmjkwuolwhrbmnsncws.supabase.co";

const SUPABASE_KEY = "sb_publishable_MH-iXcjRXDMPrdxz4N0mBw_OteOKx7w";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

// IMPORTANTE:
// Reemplazar por el número de WhatsApp del restaurante.
// Incluir código de país y área, sin +, espacios ni guiones.
// Ejemplo Uruguay: 59899123456

// Datos dinámicos del restaurante
let WHATSAPP_NUMBER = "";
let RESTAURANT_NAME = "";

// Identificar el restaurante desde la URL
const urlParams = new URLSearchParams(window.location.search);

const RESTAURANT_SLUG = urlParams.get("r") || "la-mesa";

// Moneda utilizada
const CURRENCY = "UYU";


/* =====================================
   ELEMENTOS DEL DOM
===================================== */

const menuContainer = document.getElementById("menu-container");

const categoryFilters = document.getElementById("category-filters");

const productCount = document.getElementById("product-count");

const cartBar = document.getElementById("cart-bar");

const cartCount = document.getElementById("cart-count");

const cartItemsLabel = document.getElementById("cart-items-label");

const cartTotal = document.getElementById("cart-total");

const cartPanel = document.getElementById("cart-panel");

const cartOverlay = document.getElementById("cart-overlay");

const cartItemsContainer = document.getElementById("cart-items");

const summarySubtotal = document.getElementById("summary-subtotal");

const summaryTotal = document.getElementById("summary-total");

const customerNotes = document.getElementById("customer-notes");

const whatsappButton = document.getElementById("whatsapp-button");


/* =====================================
   ESTADO DE LA APLICACIÓN
===================================== */

// Todos los productos del menú
let menu = [];

// Categoría actualmente seleccionada
let activeCategory = "Todos";

// Carrito en memoria.
// Estructura: Map(productId => cantidad)
const cart = new Map();


/* =====================================
   FORMATO DE PRECIOS
===================================== */

const currencyFormatter = new Intl.NumberFormat("es-UY", {
    style: "currency",
    currency: CURRENCY,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
});

function formatPrice(price) {
    return currencyFormatter.format(price);
}


/* =====================================
   SEGURIDAD: ESCAPAR TEXTO HTML
===================================== */

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return entities[character];
    });
}


/* =====================================
   CARGAR MENÚ DESDE BASE DE DATOS
===================================== */


async function loadMenu() {

    try {

        // 1. Obtener los datos del restaurante
        const { data: restaurant, error: restaurantError } =
            await supabaseClient
                .from("restaurants")
                .select(`
                   id,
                   name,
                   description,
                   logo_path,
                   cover_image_path,
                   whatsapp_number,
                   primary_color,
                   secondary_color,
                   font_family
               `)
                .eq("slug", RESTAURANT_SLUG)
                .eq("is_active", true)
                .single();

        if (restaurantError) throw restaurantError;

        // Guardar los datos del restaurante
        RESTAURANT_NAME = restaurant.name;
        WHATSAPP_NUMBER = restaurant.whatsapp_number;

      // Aplicar logo del restaurante
const restaurantLogo = document.getElementById("restaurant-logo");
const brandIcon = document.getElementById("brand-icon");

if (restaurant.logo_path) {
    restaurantLogo.src = restaurant.logo_path;
    restaurantLogo.alt = `Logo de ${restaurant.name}`;
    restaurantLogo.classList.remove("hidden");
    brandIcon.classList.add("hidden");
} else {
    restaurantLogo.classList.add("hidden");
    brandIcon.classList.remove("hidden");
}
       
        document.getElementById("restaurant-name").textContent =
            RESTAURANT_NAME.toUpperCase();
       
          // Aplicar nombre y descripción al hero
const heroTitle = document.getElementById("hero-title");
const heroDescription = document.getElementById("hero-description");

if (heroTitle) {
    heroTitle.textContent = restaurant.name;
}

if (heroDescription && restaurant.description) {
    heroDescription.textContent = restaurant.description;
}

       // Aplicar imagen de portada personalizada
if (restaurant.cover_image_path) {
    document.documentElement.style.setProperty(
        "--hero-image",
        `url("${restaurant.cover_image_path}")`
    );
} else {
    document.documentElement.style.removeProperty("--hero-image");
}
       
       // Aplicar identidad visual del restaurante
         const rootStyles = document.documentElement.style;

         rootStyles.setProperty(
          "--primary",
          restaurant.primary_color || "#243b2e"
         );

         rootStyles.setProperty(
          "--accent",
          restaurant.secondary_color || "#c87950"
         );

// Aplicar tipografía personalizada
const restaurantFonts = {
    system: "system-ui, -apple-system, sans-serif",
    inter: "'Inter', sans-serif",
    poppins: "'Poppins', sans-serif",
    lato: "'Lato', sans-serif",
    playfair: "'Playfair Display', serif"
};

const selectedFont = restaurantFonts[restaurant.font_family] || restaurantFonts.system;

rootStyles.setProperty("--restaurant-font", selectedFont);
       
        // 2. Obtener las categorías activas
        const { data: categoriesData, error: categoriesError } =
            await supabaseClient
                .from("categories")
                .select("id, name, sort_order")
                .eq("restaurant_id", restaurant.id)
                .eq("is_active", true)
                .order("sort_order", { ascending: true });

        if (categoriesError) throw categoriesError;

        if (!categoriesData || categoriesData.length === 0) {
            throw new Error("No hay categorías activas.");
        }


        // 3. Obtener los productos publicados y disponibles
        const categoryIds = categoriesData.map(category => category.id);

        const { data: productsData, error: productsError } =
            await supabaseClient
                .from("products")
                .select("id, category_id, name, description, price, image_path, sort_order")
                .eq("restaurant_id", restaurant.id)
                .eq("is_published", true)
                .eq("is_available", true)
                .in("category_id", categoryIds)
                .order("sort_order", { ascending: true });

        if (productsError) throw productsError;


        // 4. Adaptar los datos al formato que ya utiliza la aplicación
        const categoryNames = new Map(
            categoriesData.map(category => [
                category.id,
                category.name
            ])
        );

        const categoryOrder = new Map(
            categoriesData.map((category, index) => [
                category.name,
                index
            ])
        );

        menu = productsData.map(product => ({
            id: product.id,
            nombre: product.name,
            descripcion: product.description || "",
            precio: Number(product.price),
            categoria: categoryNames.get(product.category_id),
            imagen: product.image_path ||
                "https://placehold.co/600x450/f0ede5/243b2e?text=Plato",
            orden: product.sort_order
        }));


        // Ordenar productos por categoría y posición
        menu.sort((a, b) =>
            categoryOrder.get(a.categoria) - categoryOrder.get(b.categoria) ||
            a.orden - b.orden
        );

        if (menu.length === 0) {
            throw new Error("No hay productos disponibles en el menú.");
        }


        // 5. Mostrar categorías y productos
        renderCategories();
        renderMenu();

        console.log("Menú cargado desde Supabase:", menu.length, "productos");

    } catch (error) {

        console.error("Error al cargar el menú desde Supabase:", error);

        menuContainer.innerHTML = `
            <div class="error-message">
                <h3>No pudimos cargar el menú</h3>
                <p>Por favor, intentá nuevamente más tarde.</p>
            </div>
        `;

        productCount.textContent = "Error de carga";

    }

}



/* =====================================
   GENERAR FILTROS DE CATEGORÍAS
===================================== */

function renderCategories() {

    const categories = [
        "Todos",
        ...new Set(menu.map(product => product.categoria))
    ];

    categoryFilters.innerHTML = categories.map(category => {

        const active = category === activeCategory ? "active" : "";

        return `
            <button
                class="category-btn ${active}"
                data-category="${escapeHTML(category)}"
            >
                ${escapeHTML(category)}
            </button>
        `;

    }).join("");

}


/* =====================================
   MOSTRAR PRODUCTOS
===================================== */

function renderMenu() {

    const filteredProducts = activeCategory === "Todos"
        ? menu
        : menu.filter(product => product.categoria === activeCategory);

    productCount.textContent =
        `${filteredProducts.length} productos`;

    if (filteredProducts.length === 0) {

        menuContainer.innerHTML = `
            <div class="error-message">
                No hay productos en esta categoría.
            </div>
        `;

        return;
    }

    menuContainer.innerHTML = filteredProducts.map(product => {

        const quantity = cart.get(product.id) || 0;

        const productId = escapeHTML(product.id);

        const productName = escapeHTML(product.nombre);

        const productDescription = escapeHTML(product.descripcion);

        const productCategory = escapeHTML(product.categoria);

        const productImage = escapeHTML(product.imagen);

        const productPrice = formatPrice(product.precio);

        // Si ya está agregado, mostrar controles de cantidad
        const actionButton = quantity > 0

            ? `
                <div class="quantity-control">

                    <button
                        data-action="decrease"
                        data-id="${productId}"
                        aria-label="Quitar uno de ${productName}"
                    >−</button>

                    <span>${quantity}</span>

                    <button
                        data-action="increase"
                        data-id="${productId}"
                        aria-label="Agregar uno de ${productName}"
                    >+</button>

                </div>
            `

            : `
                <button
                    class="add-button"
                    data-action="add"
                    data-id="${productId}"
                >
                    + Agregar
                </button>
            `;


        return `

            <article class="product-card">

                <div class="product-image-wrapper">

                    <img
                        class="product-image"
                        src="${productImage}"
                        alt="${productName}"
                        loading="lazy"
                        onerror="this.onerror=null;this.src='https://placehold.co/600x450/f0ede5/243b2e?text=Plato';"
                    >

                    <span class="product-category">
                        ${productCategory}
                    </span>

                </div>

                <div class="product-info">

                    <h3>${productName}</h3>

                    <p class="product-description">
                        ${productDescription}
                    </p>

                    <div class="product-footer">

                        <span class="product-price">
                            ${productPrice}
                        </span>

                        ${actionButton}

                    </div>

                </div>

            </article>

        `;

    }).join("");

}


/* =====================================
   FILTRAR PRODUCTOS
===================================== */

categoryFilters.addEventListener("click", event => {

    const button = event.target.closest(".category-btn");

    if (!button) return;

    activeCategory = button.dataset.category;

    // Actualizar botones activos
    document.querySelectorAll(".category-btn").forEach(btn => {

        btn.classList.toggle(
            "active",
            btn.dataset.category === activeCategory
        );

    });

    renderMenu();

});


/* =====================================
   AGREGAR / QUITAR PRODUCTOS
===================================== */

function addProduct(id) {

    const product = menu.find(item => String(item.id) === String(id));

    if (!product) return;

    const currentQuantity = cart.get(product.id) || 0;

    cart.set(product.id, currentQuantity + 1);

    updateCart();

}


function decreaseProduct(id) {

    const product = menu.find(item => String(item.id) === String(id));

    if (!product) return;

    const currentQuantity = cart.get(product.id) || 0;

    if (currentQuantity <= 1) {

        cart.delete(product.id);

    } else {

        cart.set(product.id, currentQuantity - 1);

    }

    updateCart();

}


/* =====================================
   EVENTOS DE LOS PRODUCTOS
===================================== */

menuContainer.addEventListener("click", event => {

    const button = event.target.closest("[data-action]");

    if (!button) return;

    const id = button.dataset.id;

    const action = button.dataset.action;

    if (action === "add" || action === "increase") {

        addProduct(id);

    }

    if (action === "decrease") {

        decreaseProduct(id);

    }

});


/* =====================================
   CALCULAR TOTALES
===================================== */

function getCartData() {

    const items = [];

    let totalQuantity = 0;

    let totalPrice = 0;

    cart.forEach((quantity, id) => {

        const product = menu.find(
            item => String(item.id) === String(id)
        );

        if (!product) return;

        const subtotal = product.precio * quantity;

        items.push({
            ...product,
            quantity,
            subtotal
        });

        totalQuantity += quantity;

        totalPrice += subtotal;

    });

    return {
        items,
        totalQuantity,
        totalPrice
    };

}


/* =====================================
   ACTUALIZAR CARRITO
===================================== */

function updateCart() {

    const {
        items,
        totalQuantity,
        totalPrice
    } = getCartData();


    // Actualizar barra flotante

    cartCount.textContent = totalQuantity;

    cartItemsLabel.textContent =
        `${totalQuantity} ${totalQuantity === 1 ? "producto" : "productos"}`;

    cartTotal.textContent = formatPrice(totalPrice);


    // Mostrar u ocultar carrito

    cartBar.classList.toggle(
        "hidden",
        totalQuantity === 0
    );


    // Actualizar productos del menú
    renderMenu();


    // Actualizar resumen del carrito
    renderCartItems();


    // Actualizar subtotal y total
    summarySubtotal.textContent = formatPrice(totalPrice);

    summaryTotal.textContent = formatPrice(totalPrice);


    // Habilitar o deshabilitar WhatsApp
    whatsappButton.disabled = totalQuantity === 0;

}


/* =====================================
   MOSTRAR PRODUCTOS DEL CARRITO
===================================== */

function renderCartItems() {

    const { items } = getCartData();

    if (items.length === 0) {

        cartItemsContainer.innerHTML = `

            <div class="empty-cart">

                <span>🛒</span>

                <h3>Tu carrito está vacío</h3>

                <p>Agregá algunos platos para comenzar.</p>

            </div>

        `;

        return;

    }


    cartItemsContainer.innerHTML = items.map(product => {

        return `

            <div class="cart-item">

                <img
                    class="cart-item-image"
                    src="${escapeHTML(product.imagen)}"
                    alt="${escapeHTML(product.nombre)}"
                    onerror="this.onerror=null;this.src='https://placehold.co/100x100/f0ede5/243b2e?text=Plato';"
                >

                <div class="cart-item-details">

                    <h4>${escapeHTML(product.nombre)}</h4>

                    <p>${formatPrice(product.subtotal)}</p>

                </div>

                <div class="cart-item-controls">

                    <button
                        data-cart-action="decrease"
                        data-id="${escapeHTML(product.id)}"
                        aria-label="Quitar uno"
                    >−</button>

                    <span>${product.quantity}</span>

                    <button
                        data-cart-action="increase"
                        data-id="${escapeHTML(product.id)}"
                        aria-label="Agregar uno"
                    >+</button>

                </div>

            </div>

        `;

    }).join("");

}


/* =====================================
   EVENTOS DENTRO DEL CARRITO
===================================== */

cartItemsContainer.addEventListener("click", event => {

    const button = event.target.closest("[data-cart-action]");

    if (!button) return;

    const id = button.dataset.id;

    const action = button.dataset.cartAction;

    if (action === "increase") {

        addProduct(id);

    }

    if (action === "decrease") {

        decreaseProduct(id);

    }

});


/* =====================================
   ABRIR Y CERRAR EL PANEL
===================================== */

function openCart() {

    cartPanel.classList.add("open");

    cartOverlay.classList.add("active");

    cartPanel.setAttribute("aria-hidden", "false");

    cartPanel.inert = false;

    document.body.style.overflow = "hidden";

    document.getElementById("close-cart").focus();

}


function closeCart() {

    cartPanel.classList.remove("open");

    cartOverlay.classList.remove("active");

    cartPanel.setAttribute("aria-hidden", "true");

    cartPanel.inert = true;

    document.body.style.overflow = "";

    document.getElementById("open-cart").focus();

}


document.getElementById("open-cart").addEventListener("click", openCart);

document.getElementById("close-cart").addEventListener("click", closeCart);

cartOverlay.addEventListener("click", closeCart);


// Cerrar panel con Escape

document.addEventListener("keydown", event => {

    if (
        event.key === "Escape" &&
        cartPanel.classList.contains("open")
    ) {

        closeCart();

    }

});


/* =====================================
   GENERAR PEDIDO PARA WHATSAPP
===================================== */

function sendWhatsAppOrder() {

    const {
        items,
        totalQuantity,
        totalPrice
    } = getCartData();

    if (totalQuantity === 0) return;


    // Obtener notas del cliente
    const notes = customerNotes.value.trim();


    // Construir mensaje
    let message = `¡Hola! 👋 Quiero realizar un pedido en ${RESTAURANT_NAME}.\n\n`;

    message += `*MI PEDIDO*\n`;

    message += `━━━━━━━━━━━━━━━━━━\n\n`;


    // Agregar cada producto
    items.forEach(product => {

        message += `🍽️ *${product.nombre}*\n`;

        message += `Cantidad: ${product.quantity}\n`;

        message += `Precio unitario: ${formatPrice(product.precio)}\n`;

        message += `Subtotal: ${formatPrice(product.subtotal)}\n\n`;

    });


    message += `━━━━━━━━━━━━━━━━━━\n`;

    message += `*Cantidad de productos:* ${totalQuantity}\n`;

    message += `*TOTAL: ${formatPrice(totalPrice)}*\n`;


    // Agregar notas si existen
    if (notes) {

        message += `\n📝 *Notas o aclaraciones:*\n`;

        message += `${notes}\n`;

    }


    message += `\n¡Muchas gracias!`;


    // Codificar mensaje para URL
    const encodedMessage = encodeURIComponent(message);


    // Construir URL de WhatsApp
    const whatsappURL =
        `https://wa.me/${WHATSAPP_NUMBER}?text=${encodedMessage}`;


    // Abrir WhatsApp
    window.location.href = whatsappURL;

}


// Evento del botón principal
whatsappButton.addEventListener("click", sendWhatsAppOrder);


/* =====================================
   INICIAR APLICACIÓN
===================================== */

loadMenu();
