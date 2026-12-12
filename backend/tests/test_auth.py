from tests.conftest import register_and_login


def test_signup_and_me(client):
    headers = register_and_login(client)
    res = client.get("/auth/me", headers=headers)
    assert res.status_code == 200
    assert res.json()["email"] == "muskan@example.com"


def test_duplicate_email_rejected(client):
    body = {"name": "Muskan", "email": "a@example.com", "password": "Muskan@1234"}
    assert client.post("/auth/signup", json=body).status_code == 201
    assert client.post("/auth/signup", json=body).status_code == 400


def test_wrong_password(client):
    register_and_login(client)
    res = client.post("/auth/login", data={"username": "muskan@example.com", "password": "wrongpass1"})
    assert res.status_code == 401


def test_me_requires_token(client):
    assert client.get("/auth/me").status_code == 401