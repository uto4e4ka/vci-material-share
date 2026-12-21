package com.vci_material_share.vci_material_share.config;

import java.util.List;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityScheme;
import io.swagger.v3.oas.models.servers.Server;

/**
 * Общая часть OpenAPI-документа: метаданные, схема авторизации и описание
 * контекста/ошибок, одинаковое для всех контроллеров.
 */
@Configuration
public class OpenApiConfig {

    /** Имя security scheme в спецификации. */
    public static final String SECURITY_SCHEME = "cookieAuth";

    /** Заголовок активного организационного контекста. */
    public static final String ORGANIZATION_HEADER = "X-Organization-Id";
    public static final String ORGANIZATION_HEADER_DESCRIPTION =
            "Необязательный UUID организации — активный контекст запроса. "
                    + "Без заголовка используется личный контекст пользователя. "
                    + "Пользователь должен быть участником организации, иначе 403.";
    public static final String ORGANIZATION_HEADER_EXAMPLE =
            "3fa85f64-5717-4562-b3fc-2c963f66afa6";

    @Bean
    public OpenAPI materialShareOpenAPI() {
        return new OpenAPI()
                .info(new Info()
                        .title("VCI Material Share API")
                        .version("v1")
                        .description("""
                                REST API сервиса обмена материалами.

                                ## Авторизация
                                Вход выполняется через Keycloak. `POST /api/v1/auth/callback` обменивает
                                authorization code на токены и выставляет httpOnly-cookies `ACCESS_TOKEN`
                                и `REFRESH_TOKEN`. Защищённые операции читают JWT из cookie `ACCESS_TOKEN`
                                (схема `cookieAuth`): без валидного токена (и без возможности обновить его по
                                `REFRESH_TOKEN`) они возвращают 401.
                                Swagger UI работает с cookies текущего origin, поэтому для проверки
                                защищённых операций нужно сначала войти на стенде.

                                ## Организационный контекст
                                Необязательный заголовок `X-Organization-Id` задаёт организацию, от имени
                                которой выполняется операция. Без заголовка операции идут в личном контексте
                                пользователя. Администратор не может выполнять продуктовые операции
                                (создание/изменение/удаление площадок, позиций склада, лотов, заявок,
                                фотографий) — это 403. Объект, не принадлежащий активному контексту
                                (чужой `id`), возвращает 404 — его существование не раскрывается.

                                ## Ошибки
                                Ошибки приложения возвращаются в виде `{"error":"КОД","message":"..."}`.
                                Ошибки Bean Validation — в виде `{"error":"VALIDATION_ERROR","fields":{"поле":"сообщение"}}`.
                                Ответ 401 формируется при проверке JWT до выполнения операции и тела
                                прикладной ошибки не содержит.
                                """))
                .servers(List.of(new Server()
                        .url("/")
                        .description("Текущий стенд (относительно origin)")))
                .components(new Components()
                        .addSecuritySchemes(SECURITY_SCHEME, new SecurityScheme()
                                .name("ACCESS_TOKEN")
                                .type(SecurityScheme.Type.APIKEY)
                                .in(SecurityScheme.In.COOKIE)
                                .description("JWT access token Keycloak в httpOnly-cookie `ACCESS_TOKEN`. "
                                        + "Refresh выполняется на бэкенде по `REFRESH_TOKEN`, "
                                        + "если access token истёк.")));
    }
}
