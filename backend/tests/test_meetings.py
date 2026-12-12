from tests.conftest import register_and_login


def create_meeting(client, headers, title="Team Standup"):
    res = client.post("/meetings", json={"title": title}, headers=headers)
    assert res.status_code == 201
    return res.json()


def test_create_meeting(client):
    headers = register_and_login(client)
    meeting = create_meeting(client, headers)
    assert meeting["status"] == "scheduled"
    assert len(meeting["room_code"]) == 12  # abc-defg-hij


def test_list_only_my_meetings(client):
    a = register_and_login(client, email="a@example.com")
    b = register_and_login(client, email="b@example.com")
    create_meeting(client, a)
    assert len(client.get("/meetings", headers=a).json()) == 1
    assert client.get("/meetings", headers=b).json() == []


def test_join_returns_token_and_goes_live(client):
    host = register_and_login(client, email="host@example.com")
    guest = register_and_login(client, email="guest@example.com")
    meeting = create_meeting(client, host)

    res = client.post(f"/meetings/{meeting['room_code']}/join", headers=guest)
    assert res.status_code == 200
    assert res.json()["token"]
    assert res.json()["livekit_url"] == "wss://test.livekit.cloud"

    details = client.get(f"/meetings/{meeting['room_code']}", headers=host).json()
    assert details["status"] == "live"


def test_join_unknown_room(client):
    headers = register_and_login(client)
    assert client.post("/meetings/xxx-xxxx-xxx/join", headers=headers).status_code == 404


def test_only_host_can_end(client):
    host = register_and_login(client, email="host@example.com")
    guest = register_and_login(client, email="guest@example.com")
    meeting = create_meeting(client, host)
    code = meeting["room_code"]

    assert client.post(f"/meetings/{code}/end", headers=guest).status_code == 403
    res = client.post(f"/meetings/{code}/end", headers=host)
    assert res.status_code == 200
    assert res.json()["status"] == "ended"


def test_cannot_join_ended_meeting(client):
    host = register_and_login(client)
    meeting = create_meeting(client, host)
    code = meeting["room_code"]
    client.post(f"/meetings/{code}/end", headers=host)
    assert client.post(f"/meetings/{code}/join", headers=host).status_code == 400