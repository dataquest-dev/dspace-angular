#!/bin/bash
if [[ "x$ENVFILE" == "x" ]]; then
    export ENVFILE=$(pwd)/envs/.default
    echo "Using default envfile"
fi

PROJECT=${1:-unnamed_dspace}

echo "Using envfile: [$ENVFILE] for project: [$PROJECT]"

source $ENVFILE

# The vanilla compose files publish fixed host ports (5432/8080/8983/4000), which are global to
# the machine, so this `up` would fight whichever instance already owns them. When
# INSTANCE_OVERLAY points at /opt/dspace-envs/<instance>, bring the containers up through that
# overlay too: its `ports: !override` replaces the fixed ports with instance-scoped ones.
COMPOSE_FILES="-f docker/docker-compose.yml -f docker/docker-compose-rest.yml"
if [[ -n "$INSTANCE_OVERLAY" ]]; then
    COMPOSE_FILES="$COMPOSE_FILES -f $INSTANCE_OVERLAY/docker-compose-rest.yml -f $INSTANCE_OVERLAY/docker-compose.yml"
    # Optional settings of this instance only, e.g. https behind a gateway. Last, so its values win.
    if (cd ../.. && [[ -f "$INSTANCE_OVERLAY/extra.yml" ]]); then
        COMPOSE_FILES="$COMPOSE_FILES -f $INSTANCE_OVERLAY/extra.yml"
    fi
    echo "Using instance overlay: [$INSTANCE_OVERLAY]"
fi
echo "Compose files: [$COMPOSE_FILES]"

# docker-compose does not pull those that have `build` section?!
echo "====="
docker pull $DSPACE_UI_IMAGE

pushd ../..
echo "====="
docker compose --env-file $ENVFILE -f docker/cli.yml $COMPOSE_FILES pull
docker compose --env-file $ENVFILE -p $PROJECT $COMPOSE_FILES up -d --no-build --remove-orphans
popd

# Create admin user
# set DOCKER_OWNER to match our image (see cli.yml)
pushd ../..
echo "====="
#docker compose --env-file $ENVFILE -p $PROJECT -f docker/matomo-w-db.yml pull
#docker compose --env-file $ENVFILE -p $PROJECT -f docker/matomo-w-db.yml up -d --no-build

# Ensure CLI container uses the same project network
export COMPOSE_PROJECT_NAME=$PROJECT

# Use the same files as `up` above. Otherwise compose tries to recreate the network and the command never runs.
# cli.yml must be first, because the later files specify the network in more detail.
if [[ -z "$ADMIN_PASSWORD" ]]; then
    echo "ERROR: ADMIN_PASSWORD is required but not set." >&2
    exit 1
fi
if [[ -z "$USER_PASSWORD" ]]; then
    echo "ERROR: USER_PASSWORD is required but not set." >&2
    exit 1
fi
# Exit 2 marks a failed CLI command, which deploy.yml tolerates when an import follows.
fail_cli() {
    echo "ERROR: $1" >&2
    docker compose --env-file $ENVFILE -p $PROJECT -f docker/docker-compose.yml -f docker/docker-compose-rest.yml logs -n 50 || true
    exit 2
}

echo "Creating administrator user..."
if ! docker compose --env-file $ENVFILE -p $PROJECT -f docker/cli.yml $COMPOSE_FILES run --rm -T dspace-cli create-administrator -e dspace.admin.dev@dataquest.sk -f admin -l user -p "${ADMIN_PASSWORD}" -c en; then
    fail_cli "Failed to create the administrator."
fi

echo "Creating second administrator (tests may change or delete it)..."
if ! docker compose --env-file $ENVFILE -p $PROJECT -f docker/cli.yml $COMPOSE_FILES run --rm -T dspace-cli create-administrator -e dspace.admin2.dev@dataquest.sk -f admin2 -l user -p "${ADMIN_PASSWORD}" -c en; then
    fail_cli "Failed to create the second administrator."
fi

echo "Creating one administrator per tester (a logout ends every session of an account)..."
for i in 1 2 3 4 5; do
    if ! docker compose --env-file $ENVFILE -p $PROJECT -f docker/cli.yml $COMPOSE_FILES run --rm -T dspace-cli create-administrator -e dspace.tester$i.dev@dataquest.sk -f tester$i -l user -p "${ADMIN_PASSWORD}" -c en; then
        fail_cli "Failed to create the administrator of tester $i."
    fi
done

echo "Creating regular user..."
USER_EMAIL=dspace.user.dev@dataquest.sk
# On reruns, user --add can fail because the user already exists. Check the listing below instead.
docker compose --env-file $ENVFILE -p $PROJECT -f docker/cli.yml $COMPOSE_FILES run --rm dspace-cli user --add -m "$USER_EMAIL" -g meno -s priezvisko -l en -p "${USER_PASSWORD}"
if ! users=$(docker compose --env-file $ENVFILE -p $PROJECT -f docker/cli.yml $COMPOSE_FILES run --rm dspace-cli user --list) || [[ "$users" != *$'\t'"$USER_EMAIL/"* ]]; then
    fail_cli "Could not verify the regular user $USER_EMAIL."
fi

echo "Checking DSpace version..."
if ! docker compose --env-file $ENVFILE -p $PROJECT -f docker/cli.yml $COMPOSE_FILES run --rm dspace-cli version; then
    fail_cli "Failed to check the DSpace version."
fi

echo "====="
echo "Logs"
docker compose --env-file $ENVFILE -p $PROJECT -f docker/docker-compose.yml -f docker/docker-compose-rest.yml logs -n 50 || true
popd

echo "====="
echo "Copy assetstore"
docker cp assetstore dspace${INSTANCE}:/dspace/

echo "====="
echo "Finished start.sh"
