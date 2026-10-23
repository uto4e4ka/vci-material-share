# --- Сборка ---
# Maven Wrapper в репозитории неполный (нет .mvn/wrapper), поэтому берём образ с Maven
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app

COPY pom.xml .
COPY src ./src
# Кеш ~/.m2 между сборками, чтобы не качать зависимости заново
RUN --mount=type=cache,target=/root/.m2 \
    mvn -B -q -DskipTests package \
    && cp target/vci-material-share-*.jar app.jar

# --- Запуск ---
FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /app/app.jar app.jar

EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
