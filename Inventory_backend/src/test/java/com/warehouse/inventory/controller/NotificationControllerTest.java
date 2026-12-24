package com.warehouse.inventory.controller;

import com.warehouse.inventory.config.SecurityConfig;
import com.warehouse.inventory.config.WebConfig;
import com.warehouse.inventory.model.AppNotification;
import com.warehouse.inventory.model.User;
import com.warehouse.inventory.repository.AppNotificationRepository;
import com.warehouse.inventory.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.Optional;

import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(NotificationController.class)
@Import({SecurityConfig.class, WebConfig.class})
class NotificationControllerTest {
    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private AppNotificationRepository notificationRepository;

    @MockBean
    private UserRepository userRepository;

    @Test
    @WithMockUser(username = "alice", roles = "USER")
    void listsOnlyTheAuthenticatedUsersAlerts() throws Exception {
        when(notificationRepository.findAllByRecipient_UsernameOrderByCreatedAtDesc("alice"))
                .thenReturn(List.of(new AppNotification(
                        AppNotification.Type.LOW_STOCK, "Low stock: Green Tea", new User(
                                "alice", "alice@example.com", "encoded", User.Role.USER))));

        mockMvc.perform(get("/api/notifications"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].message").value("Low stock: Green Tea"))
                .andExpect(jsonPath("$[0].recipient").doesNotExist());

        verify(notificationRepository).findAllByRecipient_UsernameOrderByCreatedAtDesc("alice");
    }

    @Test
    @WithMockUser(username = "alice", roles = "USER")
    void userCannotMarkAnotherUsersAlertRead() throws Exception {
        when(notificationRepository.findByIdAndRecipient_Username(12L, "alice")).thenReturn(Optional.empty());

        mockMvc.perform(post("/api/notifications/12/read").with(csrf()))
                .andExpect(status().isNotFound());

        verify(notificationRepository, never()).save(any(AppNotification.class));
    }
}
