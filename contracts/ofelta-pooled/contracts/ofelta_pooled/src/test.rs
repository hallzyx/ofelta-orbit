#![cfg(test)]

use super::*;
use soroban_sdk::{
    testutils::{Address as _, Ledger as _},
    token::StellarAssetClient,
    Address, Env, String,
};

struct Setup {
    env: Env,
    contract_id: Address,
    token_id: Address,
    organizer: Address,
    distributor: Address,
    treasury: Address,
}

impl Setup {
    fn client(&self) -> ContractClient<'_> {
        ContractClient::new(&self.env, &self.contract_id)
    }
    fn token(&self) -> token::Client<'_> {
        token::Client::new(&self.env, &self.token_id)
    }
    fn asset_admin(&self) -> StellarAssetClient<'_> {
        StellarAssetClient::new(&self.env, &self.token_id)
    }
    fn mint(&self, to: &Address, amount: i128) {
        self.asset_admin().mint(to, &amount);
    }
}

fn setup() -> Setup {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().with_mut(|li| li.timestamp = 1_000);

    let admin = Address::generate(&env);
    let asset = env.register_stellar_asset_contract_v2(admin.clone());
    asset
        .issuer()
        .set_flag(soroban_sdk::testutils::IssuerFlags::RevocableFlag);
    let token_id = asset.address();
    let treasury = Address::generate(&env);

    let organizer = admin;
    let contract_id = env.register(Contract, (&organizer, &treasury, &token_id));
    let distributor = Address::generate(&env);
    Setup {
        env,
        contract_id,
        token_id,
        organizer,
        distributor,
        treasury,
    }
}

#[test]
fn catalog_credit_reserves_once_and_closes_at_fixed_price() {
    let s = setup();
    let client = s.client();
    let product = String::from_str(&s.env, "Aceite");
    let id = client.create_catalog_order(&1, &s.distributor, &product, &2_000, &2, &1_000);
    assert_eq!(
        id,
        client.create_catalog_order(&1, &s.distributor, &product, &2_000, &2, &1_000)
    );
    let buyer = Address::generate(&s.env);
    let demo = Address::generate(&s.env);
    client.commit_credit(&id, &buyer, &1);
    client.commit_credit(&id, &buyer, &1);
    assert_eq!(s.token().balance(&s.contract_id), 1_000);
    assert!(client.try_close_order(&id).is_err());
    client.commit_credit(&id, &demo, &2);
    assert_eq!(s.token().balance(&s.contract_id), 3_000);
    assert!(client
        .try_commit_credit(&id, &Address::generate(&s.env), &1)
        .is_err());
    s.env.ledger().with_mut(|li| li.timestamp = 2_001);
    assert_eq!(client.close_order(&id), OrderState::Executed);
    assert_eq!(client.close_order(&id), OrderState::Executed);
    assert_eq!(s.token().balance(&s.distributor), 2_970);
    assert_eq!(s.token().balance(&s.treasury), 30);
    assert_eq!(s.token().balance(&s.contract_id), 0);
}

#[test]
fn catalog_credit_refunds_below_threshold() {
    let s = setup();
    let client = s.client();
    let id = client.create_catalog_order(
        &1,
        &s.distributor,
        &String::from_str(&s.env, "Aceite"),
        &2_000,
        &2,
        &1_000,
    );
    let buyer = Address::generate(&s.env);
    client.commit_credit(&id, &buyer, &1);
    s.env.ledger().with_mut(|li| li.timestamp = 2_001);
    assert_eq!(client.close_order(&id), OrderState::Refunded);
    assert_eq!(s.token().balance(&buyer), 1_000);
    assert_eq!(s.token().balance(&s.treasury), 0);
}

#[test]
fn supplier_lot_counts_units_and_rejects_overfilling() {
    let s = setup();
    let client = s.client();
    let product = String::from_str(&s.env, "Aceite");
    let id = client.create_unit_order(&42, &s.distributor, &product, &2_000, &10, &1_000);
    assert_eq!(client.get_unit_target(&id), Some(10));
    assert_eq!(
        id,
        client.create_unit_order(&42, &s.distributor, &product, &2_000, &10, &1_000)
    );
    assert!(client
        .try_create_unit_order(&42, &s.distributor, &product, &2_000, &11, &1_000)
        .is_err());

    let first = Address::generate(&s.env);
    let second = Address::generate(&s.env);
    let third = Address::generate(&s.env);
    client.commit_credit(&id, &first, &4);
    client.commit_credit(&id, &second, &3);
    assert_eq!(client.current_price(&id), None);
    assert!(client.try_commit_credit(&id, &third, &4).is_err());
    assert_eq!(s.token().balance(&s.contract_id), 7_000);
    client.commit_credit(&id, &third, &3);
    let order = client.get_order(&id).unwrap();
    assert_eq!(order.participants.len(), 3);
    assert_eq!(order.total_units, 10);
    assert_eq!(client.current_price(&id), Some(1_000));
    assert!(client.try_close_order(&id).is_err());
    s.env.ledger().with_mut(|li| li.timestamp = 2_001);
    assert_eq!(client.close_order(&id), OrderState::Executed);
    assert_eq!(s.token().balance(&s.distributor), 9_900);
    assert_eq!(s.token().balance(&s.treasury), 100);
}

#[test]
fn supplier_lot_refunds_all_units_when_one_short() {
    let s = setup();
    let client = s.client();
    let id = client.create_unit_order(
        &43,
        &s.distributor,
        &String::from_str(&s.env, "Agua"),
        &2_000,
        &20,
        &1_000,
    );
    let first = Address::generate(&s.env);
    let second = Address::generate(&s.env);
    client.commit_credit(&id, &first, &10);
    client.commit_credit(&id, &second, &9);
    s.env.ledger().with_mut(|li| li.timestamp = 2_001);
    assert_eq!(client.close_order(&id), OrderState::Refunded);
    assert_eq!(s.token().balance(&first), 10_000);
    assert_eq!(s.token().balance(&second), 9_000);
    assert_eq!(s.token().balance(&s.distributor), 0);
    assert_eq!(s.token().balance(&s.treasury), 0);
}

fn create_order(s: &Setup, deadline: u64) -> u64 {
    s.client().create_order(
        &s.organizer,
        &s.distributor,
        &s.token_id,
        &String::from_str(&s.env, "Aceite 1L caja x12"),
        &deadline,
        &1,
        &50,
        &2,
        &40,
        &3,
        &30,
    )
}

#[test]
fn executed_order_pays_distributor_and_refunds_difference() {
    let s = setup();
    let order_id = create_order(&s, 2_000);

    let shops = [
        Address::generate(&s.env),
        Address::generate(&s.env),
        Address::generate(&s.env),
    ];
    for shop in shops.iter() {
        s.mint(shop, 10_000);
    }

    // Each shop deposits 2 units at the tier-1 price: 2 * 50 = 100.
    for shop in shops.iter() {
        s.client().commit(&order_id, shop, &2);
        assert_eq!(s.token().balance(shop), 9_900);
    }
    assert_eq!(s.token().balance(&s.contract_id), 300);

    // Tier 3 reached (3 shops): final price 30/unit.
    assert_eq!(s.client().current_price(&order_id), Some(30));

    s.env.ledger().with_mut(|li| li.timestamp = 2_500);
    let state = s.client().close_order(&order_id);
    assert_eq!(state, OrderState::Executed);

    // Distributor: 6 units * 30 = 180. Each shop refunded 100 - 60 = 40.
    assert_eq!(s.token().balance(&s.distributor), 179);
    assert_eq!(s.token().balance(&s.treasury), 1);
    for shop in shops.iter() {
        assert_eq!(s.token().balance(shop), 9_940);
    }
    assert_eq!(s.token().balance(&s.contract_id), 0);
}

#[test]
fn below_threshold_refunds_everything() {
    let s = setup();
    let order_id = s.client().create_order(
        &s.organizer,
        &s.distributor,
        &s.token_id,
        &String::from_str(&s.env, "Arroz 5kg"),
        &2_000,
        &2,
        &50,
        &3,
        &40,
        &4,
        &30,
    );

    let shop = Address::generate(&s.env);
    s.mint(&shop, 1_000);
    s.client().commit(&order_id, &shop, &2);
    assert_eq!(s.client().current_price(&order_id), None);

    s.env.ledger().with_mut(|li| li.timestamp = 2_100);
    let state = s.client().close_order(&order_id);
    assert_eq!(state, OrderState::Refunded);
    assert_eq!(s.token().balance(&shop), 1_000);
    assert_eq!(s.token().balance(&s.distributor), 0);
    assert_eq!(s.token().balance(&s.treasury), 0);
    assert_eq!(s.token().balance(&s.contract_id), 0);
}

#[test]
fn cannot_commit_twice_or_after_deadline() {
    let s = setup();
    let order_id = create_order(&s, 2_000);
    let shop = Address::generate(&s.env);
    s.mint(&shop, 1_000);

    s.client().commit(&order_id, &shop, &1);
    assert!(matches!(
        s.client().try_commit(&order_id, &shop, &1),
        Err(_)
    ));

    let late = Address::generate(&s.env);
    s.mint(&late, 1_000);
    s.env.ledger().with_mut(|li| li.timestamp = 3_000);
    assert!(matches!(
        s.client().try_commit(&order_id, &late, &1),
        Err(_)
    ));
}

#[test]
fn cannot_close_before_deadline_and_cannot_settle_twice() {
    let s = setup();
    let order_id = create_order(&s, 2_000);
    let shop = Address::generate(&s.env);
    s.mint(&shop, 1_000);
    s.client().commit(&order_id, &shop, &1);

    assert!(matches!(s.client().try_close_order(&order_id), Err(_)));

    s.env.ledger().with_mut(|li| li.timestamp = 2_500);
    assert_eq!(s.client().close_order(&order_id), OrderState::Executed);
    assert!(matches!(s.client().try_close_order(&order_id), Err(_)));
}

#[test]
fn invalid_tiers_are_rejected() {
    let s = setup();
    assert!(matches!(
        s.client().try_create_order(
            &s.organizer,
            &s.distributor,
            &s.token_id,
            &String::from_str(&s.env, "Aceite"),
            &2_000,
            &2,
            &50,
            &1,
            &40,
            &3,
            &30,
        ),
        Err(_)
    ));
}

#[test]
fn only_operator_can_create_and_only_for_configured_asset() {
    let s = setup();
    let other = Address::generate(&s.env);
    let create = |who: &Address, vendor: &Address, asset: &Address| {
        s.client().try_create_order(
            who,
            vendor,
            asset,
            &String::from_str(&s.env, "Aceite"),
            &2000,
            &1,
            &50,
            &2,
            &40,
            &3,
            &30,
        )
    };
    assert_eq!(
        create(&other, &s.distributor, &s.token_id),
        Err(Ok(Error::NotOrganizer))
    );
    assert_eq!(
        create(&s.organizer, &s.distributor, &other),
        Err(Ok(Error::InvalidPolicy))
    );
    assert_eq!(
        create(&s.organizer, &s.treasury, &s.token_id),
        Err(Ok(Error::InvalidPolicy))
    );
    assert_eq!(
        create(&s.organizer, &s.contract_id, &s.token_id),
        Err(Ok(Error::InvalidPolicy))
    );
}

#[test]
fn cancellation_is_free_and_only_before_deadline() {
    let s = setup();
    let shop = Address::generate(&s.env);
    s.mint(&shop, 500);
    let id = create_order(&s, 2000);
    s.client().commit(&id, &shop, &10);
    s.env.mock_auths(&[]);
    assert!(s.client().try_cancel_order(&id).is_err());
    s.env.mock_all_auths();
    s.client().cancel_order(&id);
    assert_eq!(s.token().balance(&shop), 500);
    assert_eq!(s.token().balance(&s.treasury), 0);
    let id = create_order(&s, 2000);
    s.client().commit(&id, &shop, &10);
    s.env.ledger().with_mut(|l| l.timestamp = 2000);
    assert_eq!(
        s.client().try_cancel_order(&id),
        Err(Ok(Error::OrderClosed))
    );
    s.client().close_order(&id);
    assert_eq!(s.token().balance(&s.treasury), 5);
    assert_eq!(s.token().balance(&s.distributor), 495);
    assert!(s.client().try_close_order(&id).is_err());
    assert_eq!(s.token().balance(&s.treasury), 5);
}

#[test]
fn blocked_commission_rolls_back_entire_payout() {
    let s = setup();
    let id = create_order(&s, 2000);
    let shop = Address::generate(&s.env);
    s.mint(&shop, 500);
    s.client().commit(&id, &shop, &10);
    s.env.ledger().with_mut(|l| l.timestamp = 2000);
    s.asset_admin().set_authorized(&s.treasury, &false);
    assert!(s.client().try_close_order(&id).is_err());
    assert_eq!(s.client().get_order(&id).unwrap().state, OrderState::Open);
    assert_eq!(s.token().balance(&s.distributor), 0);
    assert_eq!(s.token().balance(&s.contract_id), 500);
    s.asset_admin().set_authorized(&s.treasury, &true);
    s.client().close_order(&id);
    assert_eq!(s.token().balance(&s.treasury), 5);
}

#[test]
fn maximum_batch_settles_and_rejects_extra_deposits() {
    let s = setup();
    let id = create_order(&s, 2000);
    for _ in 0..MAX_SHOPS {
        let shop = Address::generate(&s.env);
        s.mint(&shop, 50);
        s.client().commit(&id, &shop, &1);
    }
    assert_eq!(
        s.client().try_commit(&id, &Address::generate(&s.env), &1),
        Err(Ok(Error::Capacity))
    );
    s.env.ledger().with_mut(|l| l.timestamp = 2000);
    s.env.cost_estimate().budget().reset_default();
    s.client().close_order(&id);
    assert_eq!(s.token().balance(&s.contract_id), 0);
    assert_eq!(s.token().balance(&s.treasury), 3);
    assert_eq!(s.token().balance(&s.distributor), 357);
}
