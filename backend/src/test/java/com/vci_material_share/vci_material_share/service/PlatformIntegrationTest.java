package com.vci_material_share.vci_material_share.service;

import com.vci_material_share.vci_material_share.common.exception.ConflictException;
import com.vci_material_share.vci_material_share.dto.DealDto.OrderInput;
import jakarta.servlet.Filter;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.context.WebApplicationContext;

import java.math.BigDecimal;
import java.util.UUID;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
        "spring.datasource.url=${MS_TEST_DB_URL}",
        "spring.datasource.username=${MS_TEST_DB_USERNAME}",
        "spring.datasource.password=${MS_TEST_DB_PASSWORD}",
        "spring.security.oauth2.resourceserver.jwt.issuer-uri=http://localhost:8081/realms/test",
        "keycloak.server-url=http://localhost:8081", "keycloak.realm=test",
        "keycloak.client-id=test", "keycloak.client-secret=test",
        "keycloak.token-uri=http://localhost:8081/token",
        "app.frontend.origin=http://localhost:3000", "app.frontend.callback-uri=http://localhost:3000/callback",
        "app.cookie.secure=false", "app.cookie.same-site=Lax", "app.cookie.access-max-age=300",
        "app.cookie.refresh-max-age=1800", "app.requests.expire-schedule.cron=-",
        "minio.public-url=http://localhost:9000",
        "minio.endpoint=http://localhost:9000", "minio.access-key=test-user",
        "minio.secret-key=test-only", "minio.bucket=test"
})
@EnabledIfEnvironmentVariable(named = "MS_TEST_DB_URL", matches = ".+")
@Transactional
class PlatformIntegrationTest {
    @MockitoBean WarehousePhotoService photos;
    @MockitoBean JwtDecoder decoder;
    @Autowired JdbcClient db;
    @Autowired DealService service;
    @Autowired ExpireOverdueRequestsService expiry;
    @Autowired PlatformTransactionManager transactions;
    @Autowired WebApplicationContext context;
    @Autowired @Qualifier("springSecurityFilterChain") Filter security;
    MockMvc mvc;
    final Cookie seller = new Cookie("ACCESS_TOKEN", "seller");
    final Cookie buyer = new Cookie("ACCESS_TOKEN", "buyer");
    final Cookie admin = new Cookie("ACCESS_TOKEN", "admin");
    final String item = "50000000-0000-0000-0000-000000000001";

    @BeforeEach
    void setup() {
        mvc = MockMvcBuilders.webAppContextSetup(context).addFilters(security).build();
        login(seller, "20000000-0000-0000-0000-000000000001");
        for (Cookie cookie : new Cookie[]{buyer, admin}) {
            String sub = db.sql("""
                    INSERT INTO users(keycloak_id,email,phone,full_name,is_admin)
                    VALUES (gen_random_uuid(),?,gen_random_uuid()::text,?,?) RETURNING keycloak_id::text
                    """).param(cookie.getValue() + "@test.invalid").param(cookie.getValue())
                    .param(cookie == admin).query(String.class).single();
            login(cookie, sub);
        }
    }

    private void login(Cookie cookie, String sub) {
        when(decoder.decode(cookie.getValue())).thenReturn(Jwt.withTokenValue(cookie.getValue())
                .header("alg", "test").subject(sub).build());
    }

    @Test
    void publicMapAndOrder() throws Exception {
        mvc.perform(get("/api/v1/offers").param("limit","1")).andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1)).andExpect(jsonPath("$.total").value(2))
                .andExpect(jsonPath("$.items[0].is_own").value(false));
        mvc.perform(post("/api/v1/orders").cookie(buyer).contentType(APPLICATION_JSON).content("""
                {"request_item_id":"%s","quantity":1.5,"pickup_method":"self_pickup"}
                """.formatted(item))).andExpect(status().isCreated())
                .andExpect(jsonPath("$.my_role").value("buyer")).andExpect(jsonPath("$.total_price").value(81000));
    }

    private String id(org.springframework.test.web.servlet.ResultActions result) throws Exception {
        return com.jayway.jsonpath.JsonPath.read(result.andReturn().getResponse().getContentAsString(), "$.id");
    }

    private String order(String quantity) throws Exception {
        return id(mvc.perform(post("/api/v1/orders").cookie(buyer).contentType(APPLICATION_JSON).content("""
                {"request_item_id":"%s","quantity":%s,"pickup_method":"self_pickup"}
                """.formatted(item, quantity))).andExpect(status().isCreated()));
    }

    private int category() {
        return db.sql("SELECT id FROM categories WHERE slug='armatura'").query(Integer.class).single();
    }

    private String purchase() throws Exception {
        return id(mvc.perform(post("/api/v1/purchases").cookie(buyer).contentType(APPLICATION_JSON).content("""
                {"location":{"lat":53.21,"lon":50.1},"radius_km":20,"deadline_at":"%s","desired_date":"%s",
                 "items":[{"category_id":%d,"quantity":1500,"unit":"kg"}]}
                """.formatted(java.time.OffsetDateTime.now().plusDays(2), java.time.LocalDate.now(), category())))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.matched_deals_count").value(1))
                .andExpect(jsonPath("$.deals_count").value(1)));
    }

    @Test
    void matchesInSaleUnitsAndCancelsOnlyProposals() throws Exception {
        String first = purchase();
        String other = purchase();
        mvc.perform(get("/api/v1/purchases/" + first).cookie(seller)).andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/purchases/" + first).cookie(buyer)).andExpect(status().isOk())
                .andExpect(jsonPath("$.deals[0].quantity").value(1.5))
                .andExpect(jsonPath("$.deals[0].unit").value("t"))
                .andExpect(jsonPath("$.deals[0].status").value("proposed"));
        String deal = db.sql("SELECT d.id::text FROM deals d JOIN orders o ON o.id=d.order_id WHERE o.buy_request_id=?::uuid")
                .param(first).query(String.class).single();
        mvc.perform(post("/api/v1/deals/" + deal + "/accept").cookie(buyer)).andExpect(status().isOk());
        for (String id : new String[]{first, other}) {
            mvc.perform(post("/api/v1/purchases/" + id + "/cancel").cookie(buyer))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("cancelled"));
        }
        mvc.perform(get("/api/v1/purchases").param("status", "cancelled").cookie(buyer))
                .andExpect(jsonPath("$.length()").value(2));
        mvc.perform(get("/api/v1/deals").param("status", "active").cookie(buyer))
                .andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].status").value("requested"));
        assertThat(db.sql("SELECT count(*) FROM orders WHERE status='cancelled'").query(Integer.class).single()).isOne();
    }

    @Test
    void reserveRecheckReleaseAndFullWriteOffKeepHistory() throws Exception {
        String first = "/api/v1/deals/" + order("2.2");
        String second = "/api/v1/deals/" + order("4.2");
        mvc.perform(post(first + "/confirm").cookie(buyer)).andExpect(status().isForbidden());
        mvc.perform(post(first + "/confirm").cookie(seller)).andExpect(status().isOk());
        mvc.perform(post(second + "/confirm").cookie(seller)).andExpect(status().isConflict());
        mvc.perform(get("/api/v1/offers").param("sale_type","lot").param("lat","53.21").param("lon","50.1"))
                .andExpect(jsonPath("$.items[0].free_quantity").value(2.0))
                .andExpect(jsonPath("$.items[0].distance_km").isNumber());
        mvc.perform(post(first + "/cancel").cookie(seller)).andExpect(status().isOk())
                .andExpect(jsonPath("$.cancelled_at").isNotEmpty());
        mvc.perform(post(second + "/confirm").cookie(seller)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/offers").param("sale_type","lot")).andExpect(jsonPath("$.total").value(0));
        mvc.perform(post(second + "/complete").cookie(buyer)).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("completed"));
        mvc.perform(post(second + "/cancel").cookie(buyer)).andExpect(status().isConflict());
        assertThat(db.sql("""
                SELECT wi.quantity=4.2 AND wi.deleted_at IS NOT NULL AND r.status='fulfilled' AND o.status='completed'
                FROM request_items ri JOIN requests r ON r.id=ri.request_id
                JOIN warehouse_items wi ON wi.id=ri.warehouse_item_id
                JOIN deals d ON d.sell_item_id=ri.id JOIN orders o ON o.id=d.order_id WHERE d.status='completed'
                """).query(Boolean.class).single()).isTrue();
        for (Cookie side : new Cookie[]{buyer,seller}) {
            mvc.perform(post(second + "/reviews").cookie(side).contentType(APPLICATION_JSON).content("{\"rating\":5}"))
                    .andExpect(status().isCreated());
        }
        mvc.perform(post(second + "/reviews").cookie(buyer).contentType(APPLICATION_JSON).content("{\"rating\":5}"))
                .andExpect(status().isConflict());
        mvc.perform(get(second).cookie(admin)).andExpect(jsonPath("$.my_role").value("admin"))
                .andExpect(jsonPath("$.reviews.length()").value(2));
    }

    @Test
    void profileAndMembershipTransferAreScoped() throws Exception {
        mvc.perform(patch("/api/v1/auth/me").cookie(buyer).contentType(APPLICATION_JSON)
                .content("""
                        {"full_name":"Иван Петров","phone":"+79000000011"}
                        """)).andExpect(status().isOk()).andExpect(jsonPath("$.full_name").value("Иван Петров"));
        String org = id(mvc.perform(post("/api/v1/organisations").cookie(buyer).contentType(APPLICATION_JSON)
                .content("{\"name\":\"Строй\"}")).andExpect(status().isCreated())
                .andExpect(jsonPath("$.is_creator").value(true)));
        String path = "/api/v1/organisations/" + org;
        mvc.perform(get(path).cookie(seller)).andExpect(status().isNotFound());
        mvc.perform(post(path + "/members").cookie(buyer).contentType(APPLICATION_JSON)
                .content("{\"email\":\"demo-seller@example.invalid\"}")).andExpect(status().isOk())
                .andExpect(jsonPath("$.members_count").value(2));
        String creator = db.sql("SELECT id::text FROM users WHERE full_name='Иван Петров'").query(String.class).single();
        mvc.perform(delete(path + "/members/" + creator).cookie(buyer)).andExpect(status().isConflict());
        mvc.perform(post(path + "/transfer-creator").cookie(buyer).contentType(APPLICATION_JSON).content("""
                {"new_creator_user_id":"10000000-0000-0000-0000-000000000001"}
                """)).andExpect(status().isOk()).andExpect(jsonPath("$.is_creator").value(false));
        mvc.perform(delete(path + "/members/" + creator).cookie(buyer)).andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/organisations/my").cookie(seller)).andExpect(jsonPath("$.items[0].is_creator").value(true));
        mvc.perform(get("/api/v1/dashboard/summary").cookie(seller).header("X-Organization-Id", org))
                .andExpect(jsonPath("$.sites_total").value(0)).andExpect(jsonPath("$.organisations_count").value(1));
        mvc.perform(get("/api/v1/dashboard/summary").cookie(buyer).header("X-Organization-Id", org))
                .andExpect(status().isForbidden());
    }

    @Test
    void moderationAndTasksFollowRealDealStatus() throws Exception {
        mvc.perform(get("/api/v1/admin/overview")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/admin/overview").cookie(buyer)).andExpect(status().isForbidden());
        mvc.perform(delete("/api/v1/admin/categories/" + category()).cookie(admin)).andExpect(status().isConflict());
        String deal = "/api/v1/deals/" + order("1");
        mvc.perform(get("/api/v1/dashboard/tasks").cookie(seller)).andExpect(jsonPath("$.total").value(1));
        mvc.perform(get("/api/v1/dashboard/tasks").cookie(buyer)).andExpect(jsonPath("$.total").value(0));
        mvc.perform(post(deal + "/confirm").cookie(seller)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/dashboard/summary").cookie(seller))
                .andExpect(jsonPath("$.warehouse_free").value(2)).andExpect(jsonPath("$.deals_active").value(1));
        mvc.perform(get("/api/v1/dashboard/tasks").cookie(buyer)).andExpect(jsonPath("$.total").value(1));
        String path = "/api/v1/admin/users/10000000-0000-0000-0000-000000000001";
        mvc.perform(post(path + "/block").cookie(admin).contentType(APPLICATION_JSON)
                .content("{\"reason\":\"test\"}")).andExpect(status().isOk())
                .andExpect(jsonPath("$.blocked_reason").value("test"));
        mvc.perform(get("/api/v1/admin/overview").cookie(admin)).andExpect(jsonPath("$.requests_blocked").value(2));
        mvc.perform(get("/api/v1/offers")).andExpect(jsonPath("$.total").value(0));
        mvc.perform(post(path + "/unblock").cookie(admin)).andExpect(status().isOk());
        mvc.perform(get(deal).cookie(seller)).andExpect(jsonPath("$.status").value("cancelled"));
    }


    @Test
    void concurrentConfirmationsCannotOversell() throws Exception {
        // Отдельно фиксируем только данные этого теста, чтобы обе транзакции видели заказы.
        var tx = new TransactionTemplate(transactions);
        tx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        UUID user = UUID.randomUUID();
        var principal = Jwt.withTokenValue("other").header("alg","test").subject(user.toString()).build();
        var sellerJwt = decoder.decode(seller.getValue());
        try {
            tx.executeWithoutResult(ignored -> db.sql("""
                    INSERT INTO users(id,keycloak_id,email,phone,full_name)
                    VALUES (?,?,?,?,'Покупатель')
                    """).param(user).param(user).param(user + "@test.invalid").param(user.toString()).update());
            var input = new OrderInput(UUID.fromString(item), new BigDecimal("3"), "self_pickup", null, null, null);
            UUID a = tx.execute(ignored -> service.order(principal, null, input).deal().id());
            UUID b = tx.execute(ignored -> service.order(principal, null, input).deal().id());
            var start = new CyclicBarrier(2);
            try (var pool = Executors.newFixedThreadPool(2)) {
                var first = pool.submit(() -> tryConfirm(start, sellerJwt, a));
                var second = pool.submit(() -> tryConfirm(start, sellerJwt, b));
                assertThat(first.get(15, TimeUnit.SECONDS)).isNotEqualTo(second.get(15, TimeUnit.SECONDS));
            }
            assertThat(db.sql("""
                    SELECT sum(d.quantity) FROM deals d JOIN orders o ON o.id=d.order_id
                    WHERE o.buyer_user_id=? AND d.status='confirmed'
                    """).param(user).query(BigDecimal.class).single()).isEqualByComparingTo("3");
        } finally {
            tx.executeWithoutResult(ignored -> {
                db.sql("DELETE FROM deals WHERE order_id IN (SELECT id FROM orders WHERE buyer_user_id=?)")
                        .param(user).update();
                db.sql("DELETE FROM orders WHERE buyer_user_id=?").param(user).update();
                db.sql("DELETE FROM users WHERE id=?").param(user).update();
            });
        }
    }

    private boolean tryConfirm(CyclicBarrier start, Jwt jwt, UUID id) throws Exception {
        start.await(5, TimeUnit.SECONDS);
        try {
            service.change(jwt, null, id, DealService.Action.CONFIRM);
            return true;
        } catch (ConflictException expected) {
            return false;
        }
    }

    @Test
    void adminModeratesRequestsComplaintsAndCategoryTree() throws Exception {
        String categories = "/api/v1/admin/categories";
        var response = mvc.perform(post(categories).cookie(admin).contentType(APPLICATION_JSON)
                .content("{\"name\":\"Тест\",\"slug\":\"test-only\"}")).andExpect(status().isCreated());
        int newId = com.jayway.jsonpath.JsonPath.read(response.andReturn().getResponse().getContentAsString(), "$.id");
        mvc.perform(patch(categories + "/" + newId).cookie(admin).contentType(APPLICATION_JSON)
                .content("{\"parent_id\":1}")).andExpect(jsonPath("$.parent_id").value(1));
        mvc.perform(patch(categories + "/" + newId).cookie(admin).contentType(APPLICATION_JSON)
                .content("{\"parent_id\":null}")).andExpect(jsonPath("$.parent_id").isEmpty());
        mvc.perform(delete(categories + "/" + newId).cookie(admin)).andExpect(status().isNoContent());
        String request = "/api/v1/admin/requests/40000000-0000-0000-0000-000000000001";
        mvc.perform(post(request + "/block").cookie(admin).contentType(APPLICATION_JSON)
                .content("{\"reason\":\"Проверка\"}")).andExpect(jsonPath("$.blocked_reason").value("Проверка"));
        mvc.perform(get("/api/v1/admin/requests?status=blocked").cookie(admin)).andExpect(jsonPath("$.length()").value(1));
        mvc.perform(post(request + "/unblock").cookie(admin)).andExpect(jsonPath("$.status").value("active"));
        String complaint = db.sql("""
                INSERT INTO complaints(author_user_id, target_user_id, reason)
                SELECT id,'10000000-0000-0000-0000-000000000001','Проверка' FROM users
                WHERE email='buyer@test.invalid' RETURNING id::text
                """).query(String.class).single();
        String path = "/api/v1/admin/complaints/" + complaint;
        mvc.perform(get("/api/v1/admin/complaints?status=new").cookie(admin)).andExpect(jsonPath("$.length()").value(1));
        mvc.perform(post(path + "/resolve").cookie(admin)).andExpect(jsonPath("$.handled_by").isNotEmpty())
                .andExpect(jsonPath("$.status").value("resolved"));
        mvc.perform(post(path + "/reject").cookie(admin)).andExpect(status().isConflict());
    }

    @Test
    void orderValidationAndPartialCompletion() throws Exception {
        String body = """
                {"request_item_id":"%s","quantity":1,"pickup_method":"self_pickup",
                 "destination_location":{"lat":53.1959,"lon":50.1002}}
                """.formatted(item);
        mvc.perform(post("/api/v1/orders").cookie(buyer).contentType(APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/v1/orders").cookie(admin).contentType(APPLICATION_JSON).content(body))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/v1/orders").cookie(seller).contentType(APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest());
        String path = "/api/v1/deals/" + order("1.2");
        mvc.perform(post(path + "/complete").cookie(buyer)).andExpect(status().isConflict());
        mvc.perform(post(path + "/confirm").cookie(seller)).andExpect(status().isOk());
        mvc.perform(post(path + "/complete").cookie(buyer)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/offers?sale_type=lot").cookie(seller))
                .andExpect(jsonPath("$.items[0].quantity").value(3.0))
                .andExpect(jsonPath("$.items[0].free_quantity").value(3.0))
                .andExpect(jsonPath("$.items[0].is_own").value(true));
    }

    @Test
    void profileDuplicatePhoneIsConflict() throws Exception {
        mvc.perform(patch("/api/v1/auth/me").cookie(buyer).contentType(APPLICATION_JSON).content("""
                {"full_name":"Иван Петров","phone":"+79000000001"}
                """)).andExpect(status().isConflict());
    }


    @Test
    void companyOrderIsInvisibleInPersonalContextAndCanBeRejected() throws Exception {
        String org = id(mvc.perform(post("/api/v1/organisations").cookie(buyer).contentType(APPLICATION_JSON)
                .content("{\"name\":\"Поставка\"}")).andExpect(status().isCreated()));
        String path = "/api/v1/deals/" + id(mvc.perform(post("/api/v1/orders").cookie(buyer)
                .header("X-Organization-Id", org).contentType(APPLICATION_JSON).content("""
                {"request_item_id":"%s","quantity":2,"pickup_method":"platform_logistics"}
                """.formatted(item))).andExpect(status().isCreated()));
        mvc.perform(get(path).cookie(buyer)).andExpect(status().isNotFound());
        mvc.perform(get(path).cookie(buyer).header("X-Organization-Id", org))
                .andExpect(jsonPath("$.buyer_name").value("Поставка"));
        mvc.perform(post(path + "/reject").cookie(seller)).andExpect(jsonPath("$.status").value("rejected"));
        mvc.perform(get("/api/v1/deals?role=buyer&status=cancelled").cookie(buyer).header("X-Organization-Id", org))
                .andExpect(jsonPath("$[0].status").value("rejected"));
    }

    @Test
    void expiredPurchaseCancelsProposalButNotConfirmedDeal() throws Exception {
        String first = purchase();
        String other = purchase();
        String deal = db.sql("SELECT d.id::text FROM deals d JOIN orders o ON o.id=d.order_id WHERE o.buy_request_id=?::uuid")
                .param(first).query(String.class).single();
        mvc.perform(post("/api/v1/deals/" + deal + "/accept").cookie(buyer)).andExpect(status().isOk());
        mvc.perform(post("/api/v1/deals/" + deal + "/confirm").cookie(seller)).andExpect(status().isOk());
        db.sql("UPDATE requests SET deadline_at=now()-interval '1 minute' WHERE kind='buy'").update();
        expiry.execute();
        mvc.perform(get("/api/v1/purchases/" + first).cookie(buyer)).andExpect(jsonPath("$.status").value("expired"))
                .andExpect(jsonPath("$.deals[0].status").value("confirmed"));
        mvc.perform(get("/api/v1/purchases/" + other).cookie(buyer)).andExpect(jsonPath("$.status").value("expired"))
                .andExpect(jsonPath("$.deals[0].status").value("cancelled"));
    }

    @Test
    void guestAccessAndGeoValidation() throws Exception {
        for (String endpoint : new String[]{"organisations/my","dashboard/summary","dashboard/tasks","purchases","deals"}) {
            mvc.perform(get("/api/v1/" + endpoint)).andExpect(status().isUnauthorized());
        }
        mvc.perform(post("/api/v1/orders")).andExpect(status().isUnauthorized());
        mvc.perform(patch("/api/v1/auth/me")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/offers?lat=0")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/offers?lat=0&lon=0&radius_km=101")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/offers?lat=0&lon=0")).andExpect(jsonPath("$.total").value(0));
        mvc.perform(get("/api/v1/offers").param("q","арматура")).andExpect(jsonPath("$.total").value(1));
    }


    @Test
    void openApiDescribesDistinctCards() throws Exception {
        mvc.perform(get("/v3/api-docs")).andExpect(status().isOk())
                .andExpect(jsonPath("$.components.schemas.OrganisationCard.properties.members").exists())
                .andExpect(jsonPath("$.components.schemas.PurchaseCard.properties.deals").exists())
                .andExpect(jsonPath("$.components.schemas.DealCard.properties.reviews").exists());
    }

}
