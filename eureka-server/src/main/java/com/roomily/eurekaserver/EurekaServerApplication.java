package com.roomily.eurekaserver;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.netflix.eureka.server.EnableEurekaServer;

/**
 * Máy chủ Service Registry & Discovery (Netflix Eureka) chạy tại cổng 8761.
 * Tiếp nhận đăng ký địa chỉ của API Gateway và 4 microservice nghiệp vụ,
 * cho phép API Gateway định tuyến động theo tên dịch vụ (lb://SERVICE-NAME)
 * thay vì phụ thuộc địa chỉ IP/Port cố định.
 */
@SpringBootApplication
@EnableEurekaServer
public class EurekaServerApplication {
    public static void main(String[] args) {
        SpringApplication.run(EurekaServerApplication.class, args);
    }
}
