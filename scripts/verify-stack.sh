#!/usr/bin/env bash
# Preflight check cho máy test dự phòng (macOS / Linux / Git Bash)
set -u

FAIL=0

check_http() {
  local name="$1"
  local url="$2"
  local code
  code=$(curl -sS -o /dev/null -w "%{http_code}" --max-time 8 "$url" 2>/dev/null || echo "000")
  if [[ "$code" == "200" ]]; then
    printf "[PASS] %-30s -> %s\n" "$name" "$code"
  else
    printf "[FAIL] %-30s -> %s (%s)\n" "$name" "$code" "$url"
    FAIL=1
  fi
}

if ! command -v docker >/dev/null 2>&1; then
  echo "[FAIL] Docker CLI chưa được cài đặt."
  exit 1
fi

if ! docker info >/dev/null 2>&1; then
  echo "[FAIL] Docker daemon chưa chạy. Vui lòng khởi động Docker Desktop trước."
  exit 1
fi
echo "[PASS] Docker daemon đang hoạt động."

RUNNING=$(docker compose ps --status running --services 2>/dev/null || true)
SERVICES=(mysql redis rabbitmq eureka-server auth-service property-rental-service billing-payment-service notification-service api-gateway frontend)

for svc in "${SERVICES[@]}"; do
  if echo "$RUNNING" | grep -qx "$svc"; then
    printf "[PASS] Container đang chạy: %s\n" "$svc"
  else
    printf "[FAIL] Container chưa chạy: %s\n" "$svc"
    FAIL=1
  fi
done

check_http "Frontend" "http://localhost:5173/"
check_http "Eureka Health" "http://localhost:8761/actuator/health"
check_http "Gateway Public Room Search" "http://localhost:8080/api/v1/rooms/search"
check_http "SOAP WSDL" "http://localhost:8080/ws/transactions.wsdl"

if [[ "$FAIL" -ne 0 ]]; then
  echo ""
  echo "Stack preflight FAILED. Kiểm tra thêm bằng: docker compose ps && docker compose logs <service>"
  exit 1
fi

echo ""
echo "Stack preflight PASSED. Sẵn sàng chạy kiểm thử API / Webhook / Race-Condition."
exit 0
