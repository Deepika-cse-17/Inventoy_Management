package com.warehouse.inventory.service;

import com.warehouse.inventory.model.User;
import com.warehouse.inventory.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
public class DefaultUsersInitializer implements CommandLineRunner {
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final String adminUsername;
    private final String adminEmail;
    private final String adminPassword;

    public DefaultUsersInitializer(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            @Value("${app.auth.admin.username:admin}") String adminUsername,
            @Value("${app.auth.admin.email:}") String adminEmail,
            @Value("${app.auth.admin.password}") String adminPassword) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.adminUsername = adminUsername.trim().toLowerCase(java.util.Locale.ROOT);
        this.adminEmail = adminEmail.trim().toLowerCase(java.util.Locale.ROOT);
        this.adminPassword = requirePassword("ADMIN_PASSWORD", adminPassword);
    }

    @Override
    public void run(String... args) {
        createIfMissing(adminUsername, adminEmail, adminPassword, User.Role.ADMIN);
    }

    private void createIfMissing(String username, String email, String password, User.Role role) {
        if (!userRepository.existsByUsername(username)) {
            userRepository.save(new User(username, email.isBlank() ? null : email, passwordEncoder.encode(password), role));
        } else if (!email.isBlank()) {
            userRepository.findByUsername(username).ifPresent(user -> {
                if (user.getEmail() == null || user.getEmail().isBlank()) {
                    user.setEmail(email);
                    userRepository.save(user);
                }
            });
        }
    }

    private static String requirePassword(String variable, String password) {
        if (password == null || password.isBlank()) {
            throw new IllegalStateException(variable + " must be configured before the application starts");
        }
        return password;
    }
}