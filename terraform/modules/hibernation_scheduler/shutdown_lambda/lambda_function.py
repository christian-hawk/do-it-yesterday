import boto3, os, time

def parse_list(env_key):
    val = os.environ.get(env_key, "")
    return [v.strip() for v in val.split(",") if v.strip()]

def lambda_handler(event, context):
    # ECS
    if os.environ.get("SHUTDOWN_ECS") == "true":
        ecs = boto3.client("ecs")
        for service in parse_list("ECS_SERVICES"):
            cluster = os.environ.get("ECS_CLUSTER", "default")
            print(f"Scaling down ECS service: {cluster}/{service}")
            ecs.update_service(cluster=cluster, service=service, desiredCount=0)

    # RDS
    if os.environ.get("SHUTDOWN_RDS") == "true":
        rds = boto3.client("rds")
        for db_id in parse_list("RDS_INSTANCES"):
            print(f"Stopping RDS instance: {db_id}")
            rds.stop_db_instance(DBInstanceIdentifier=db_id)

    # EC2
    if os.environ.get("SHUTDOWN_EC2") == "true":
        ec2 = boto3.client("ec2")
        instances = parse_list("EC2_INSTANCES")
        if instances:
            print(f"Terminating EC2 instances: {instances}")
            ec2.terminate_instances(InstanceIds=instances)

    # NAT Gateway
    if os.environ.get("SHUTDOWN_NAT") == "true":
        ec2 = boto3.client("ec2")
        for nat in parse_list("NAT_GATEWAY_IDS"):
            print(f"Deleting NAT Gateway: {nat}")
            ec2.delete_nat_gateway(NatGatewayId=nat)

    # VPN
    if os.environ.get("SHUTDOWN_VPN") == "true":
        ec2 = boto3.client("ec2")
        for vpn in parse_list("VPN_ENDPOINT_IDS"):
            print(f"Deleting VPN endpoint: {vpn}")
            ec2.delete_client_vpn_endpoint(ClientVpnEndpointId=vpn)

    # ALB
    if os.environ.get("SHUTDOWN_ALB") == "true":
        elb = boto3.client("elbv2")
        for alb in parse_list("ALB_ARNs"):
            print(f"Deleting ALB: {alb}")
            elb.delete_load_balancer(LoadBalancerArn=alb)

    # EIP
    if os.environ.get("SHUTDOWN_EIPS") == "true":
        ec2 = boto3.client("ec2")
        waiter = ec2.get_waiter('instance_terminated')
        for instance_id in parse_list("EC2_INSTANCES"):
            print(f"Waiting for EC2 instance {instance_id} to terminate before releasing EIP.")
            waiter.wait(InstanceIds=[instance_id])


        print(f"Waiting for NAT Gateway to be deleted: {nat}")
        while True:
            response = ec2.describe_nat_gateways(NatGatewayIds=[nat])
            state = response['NatGateways'][0]['State']
            if state == 'deleted':
                print(f"NAT Gateway {nat} has been deleted.")
                break
            elif state == 'failed':
                raise Exception(f"Failed to delete NAT Gateway {nat}.")
            else:
                print(f"NAT Gateway {nat} is in state: {state}. Waiting...")
                time.sleep(10)

        for eip in parse_list("EIP_ALLOCATION_IDS"):
            print(f"Releasing Elastic IP: {eip}")
            ec2.release_address(AllocationId=eip)



    return {"status": "shutdown completed"}
