package com.vci_material_share.vci_material_share.service;

import com.vci_material_share.vci_material_share.common.exception.BusinessException;
import com.vci_material_share.vci_material_share.common.exception.ConflictException;
import com.vci_material_share.vci_material_share.common.exception.ForbiddenException;
import com.vci_material_share.vci_material_share.common.exception.NotFoundException;
import com.vci_material_share.vci_material_share.domain.User;
import com.vci_material_share.vci_material_share.dto.DealDto.OrderInput;
import com.vci_material_share.vci_material_share.repository.*;
import com.vci_material_share.vci_material_share.repository.TradeRepository.Parties;
import com.vci_material_share.vci_material_share.repository.TradeRepository.Sale;
import com.vci_material_share.vci_material_share.secure.OwnerContext;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jwt.Jwt;

import java.math.BigDecimal;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

class PlatformServiceTest {
    private final UUID actor = UUID.randomUUID();
    private final UUID company = UUID.randomUUID();
    private final UUID seller = UUID.randomUUID();
    private final UUID item = UUID.randomUUID();
    private final UUID deal = UUID.randomUUID();
    private final Jwt jwt = Jwt.withTokenValue("token").header("alg","test").subject(actor.toString()).build();
    private final OwnerContext personal = new OwnerContext(actor, null, false);
    private final OwnerContext organisation = new OwnerContext(actor, company, false);
    private final UserAccessValidator access = mock(UserAccessValidator.class);
    private final TradeRepository trades = mock(TradeRepository.class);
    private final DealService service = new DealService(access, trades, mock(DealQueryRepository.class));

    private Parties trade(String status) {
        return new Parties(null, company, seller, null, item, null, UUID.randomUUID(), BigDecimal.TWO, status);
    }

    private Sale sale(UUID user, UUID org, BigDecimal free) {
        return new Sale(UUID.randomUUID(), item, user, org, true, true, false, false,
                BigDecimal.TEN, BigDecimal.ONE, BigDecimal.TEN, free);
    }

    @Test
    void authorInPersonalContextCannotActForCompany() {
        when(access.writableContext(jwt, null)).thenReturn(personal);
        when(trades.parties(deal, false)).thenReturn(trade("confirmed"));
        assertThatThrownBy(() -> service.change(jwt, null, deal, DealService.Action.COMPLETE))
                .isInstanceOf(NotFoundException.class);
        verify(trades, never()).writeOff(any(), any());
        assertThat(DealService.role(organisation, trade("confirmed"))).isEqualTo("buyer");
    }

    @Test
    void selfPurchaseIsCheckedByOwnerNotAuthor() {
        var input = new OrderInput(item, BigDecimal.ONE, "self_pickup", null, null, null);
        var own = sale(null, company, BigDecimal.TEN);
        assertThatThrownBy(() -> DealService.validateOrder(organisation, input, own))
                .isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> DealService.validateOrder(personal, input, sale(actor,null,BigDecimal.TEN)))
                .isInstanceOf(BusinessException.class);
        assertThatCode(() -> DealService.validateOrder(personal, input, own)).doesNotThrowAnyException();
    }

    @Test
    void staleRequestCannotReserveAlreadyConfirmedStock() {
        when(access.writableContext(jwt, null)).thenReturn(new OwnerContext(seller, null, false));
        var requested = trade("requested");
        when(trades.parties(eq(deal), anyBoolean())).thenReturn(requested);
        when(trades.lockSale(item, null)).thenReturn(Optional.of(sale(seller, null, BigDecimal.ONE)));
        assertThatThrownBy(() -> service.change(jwt, null, deal, DealService.Action.CONFIRM))
                .isInstanceOf(ConflictException.class);
        verify(trades, never()).transition(any(), any());
    }

    @Test
    void concurrentCancellationPreventsWriteOffAfterWaitingForLock() {
        when(access.writableContext(jwt, "org")).thenReturn(organisation);
        when(trades.parties(deal, false)).thenReturn(trade("confirmed"));
        when(trades.lockSale(item, null)).thenReturn(Optional.of(sale(seller, null, BigDecimal.ZERO)));
        when(trades.parties(deal, true)).thenReturn(trade("cancelled"));
        assertThatThrownBy(() -> service.change(jwt, "org", deal, DealService.Action.COMPLETE))
                .isInstanceOf(ConflictException.class);
        verify(trades, never()).writeOff(any(), any());
    }

    @Test
    void ordinaryUserCannotModerateAndAdminCannotTrade() {
        UserRepository users = mock(UserRepository.class);
        var validator = new UserAccessValidator(users, mock(OrganizationRepository.class),
                mock(OrganizationMemberRepository.class));
        User user = User.builder().id(actor).build();
        when(users.findByKeycloakId(actor)).thenReturn(Optional.of(user));
        var moderation = mock(ModerationRepository.class);
        assertThatThrownBy(() -> new AdminService(validator, moderation, trades).delete(jwt, 1))
                .isInstanceOf(ForbiddenException.class);
        verifyNoInteractions(moderation);
        user.setAdmin(true);
        assertThatThrownBy(() -> validator.writableContext(jwt, null)).isInstanceOf(ForbiddenException.class);
    }

    @Test
    void categoryReferencedByHistoricalRowsIsProtected() {
        var moderation = mock(ModerationRepository.class);
        when(moderation.used(42)).thenReturn(true);
        assertThatThrownBy(() -> new AdminService(access, moderation, trades).delete(jwt, 42))
                .isInstanceOf(ConflictException.class);
        verify(moderation, never()).delete(anyInt());
    }
}
