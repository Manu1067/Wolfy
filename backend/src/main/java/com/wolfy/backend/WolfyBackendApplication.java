package com.wolfy.backend;

import java.time.Clock;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class WolfyBackendApplication {

	public static void main(String[] args) {
		SpringApplication.run(WolfyBackendApplication.class, args);
	}

	@Bean
	Clock wolfyClock() {
		return Clock.systemUTC();
	}
}
